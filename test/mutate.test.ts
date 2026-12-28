import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test, type TestContext } from "node:test";
import { temporaryFolder, until } from "@arthur/core/testing";

// AR0579: `npm run mutate` names the mutants of the branch's change that no test catches.

const MUTATE = join(import.meta.dirname, "mutate.ts");
const LIMIT = "export function over(n: number): boolean {\n\treturn n > 3;\n}\nexport function under(n: number): boolean {\n\treturn n < 10;\n}\nexport const most = 5;\n";
const HEAD = 'import assert from "node:assert/strict";\nimport { appendFileSync, readFileSync, writeFileSync } from "node:fs";\nimport { test } from "node:test";\n';
// In a test of package a: whether limit.ts is not the branch's, so a mutant of it is written, as a fixture fails only then.
const MUTATED = `readFileSync(new URL("../src/limit.ts", import.meta.url), "utf8") !== ${JSON.stringify(LIMIT)}`;
// Package a's tests: its same-name test, one more that imports limit.ts, one that reaches it only through a helper and marks
// each run in `far.ran`; package b's test fails on any run, so a mutant of a caught by b's tests would hide a survivor.
const TESTS = {
	"packages/a/test/limit.test.ts": `${HEAD}import { over, under } from "../src/limit.ts";\ntest("over and under", () => {\n\tassert.equal(over(4), true);\n\tassert.equal(over(3), false);\n\tassert.equal(under(5), true);\n});\n`,
	"packages/a/test/other.test.ts": `${HEAD}import { under } from "../src/limit.ts";\ntest("10 is not under", () => assert.equal(under(10), false));\n`,
	"packages/a/test/helper.ts": 'export { under } from "../src/limit.ts";\n',
	"packages/a/test/far.test.ts": `${HEAD}import { under } from "./helper.ts";\ntest("9 is under", () => {\n\tappendFileSync(new URL("../../../far.ran", import.meta.url), "x");\n\tassert.equal(under(9), true);\n});\n`,
	"packages/b/package.json": "{}\n",
	"packages/b/test/b.test.ts": `${HEAD}test("b", () => assert.fail("package b's tests run only for package b"));\n`,
};

// A same-name test that keeps its TMPDIR's path in `blocked.tmp`, closes a folder there as a test can (chmod 0, its cleanup
// never reached), starts two processes out of its process group as a test job's wrapper and agent are (detached), one naming
// its TMPDIR in its arguments, one working there, their pids in `left.pid`, then its own pid in `blocked.pid`, and blocks.
const BLOCKS = `${HEAD}import { spawn } from "node:child_process";\nimport { chmodSync, mkdirSync } from "node:fs";\nimport { tmpdir } from "node:os";\nimport { join } from "node:path";\ntest("blocks", async () => {\n\tmkdirSync(join(tmpdir(), "closed", "inside"), { recursive: true });\n\tchmodSync(join(tmpdir(), "closed"), 0);\n\twriteFileSync(new URL("../../../blocked.tmp", import.meta.url), tmpdir());\n\tconst keep = (args, cwd) => spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)", ...args], { cwd, detached: true, stdio: "ignore" }).pid;\n\twriteFileSync(new URL("../../../left.pid", import.meta.url), [keep([tmpdir()], "/"), keep([], tmpdir())].join(" "));\n\twriteFileSync(new URL("../../../blocked.pid", import.meta.url), String(process.pid));\n\tawait new Promise(() => setInterval(() => {}, 1000));\n});\n`;
// No folder of a mutant's test run is left: the TMPDIR the blocked test saw, and none of mutate's in this test's own (AR0798).
function noScratch(root: string): void {
	assert.equal(existsSync(readFileSync(join(root, "blocked.tmp"), "utf8")), false, "the blocked test's TMPDIR is gone");
	assert.deepEqual(readdirSync(tmpdir()).filter((name) => name.startsWith("arthur-mutate-")), []);
}

// A process that runs, not gone and no zombie (killed, not reaped yet).
function runs(pid: number): boolean {
	try {
		return !/^\d+ \(.*\) Z /.test(readFileSync(`/proc/${pid}/stat`, "utf8"));
	} catch {
		return false;
	}
}

// A process of the user's outside every test run's TMPDIR, detached as a test job's wrapper is, killed at the test's end.
function outsider(t: TestContext): number {
	const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { cwd: temporaryFolder(), detached: true, stdio: "ignore" });
	t.after(() => child.kill("SIGKILL"));
	return child.pid ?? assert.fail("the outsider did not start");
}

// No process the blocked test left out of its process group runs, either one; the `outside` one, which no test run's TMPDIR
// holds or its arguments name, was never signalled and runs on (AR0742).
async function noneLeft(root: string, outside: number): Promise<void> {
	const left = readFileSync(join(root, "left.pid"), "utf8").split(" ").map(Number);
	assert.equal(left.length, 2, "the blocked test started both");
	await until("the processes the blocked test left gone", () => !left.some(runs));
	assert.equal(runs(outside), true, "a process outside the test run's TMPDIR runs on");
}

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const mutate = (root: string, ...args: string[]) => spawnSync(process.execPath, [MUTATE, ...args], { cwd: root, encoding: "utf8" });

// mutate with a clock that, as mutate.ts reads it, stands still: its nth read is `offsets`' nth ms past the start, the last one
// for each read after. The first read sets the deadline, each later one checks it: before a mutant, then before each tier. A
// run past 60 s is stopped (SIGTERM, no summary): a test run the deadline must cut in 2 s would else end at RUN_MS's 600 s.
function late(root: string, offsets: readonly number[], ...args: string[]) {
	const clock = join(temporaryFolder(), "clock.mjs");
	const code = `const [real, start, at] = [Date.now, Date.now(), ${JSON.stringify(offsets)}];\nlet reads = 0;\n`;
	writeFileSync(clock, `${code}Date.now = () => (new Error().stack.includes("/mutate.ts:") ? start + at[Math.min(reads++, at.length - 1)] : real());\n`);
	return spawnSync(process.execPath, ["--import", clock, MUTATE, ...args], { cwd: root, encoding: "utf8", timeout: 60_000 });
}

// A repository whose main holds the tests, a first limit.ts and notes.ts, and whose branch `work`, checked out, changes
// limit.ts to LIMIT, adds only a comment and a type to notes.ts, and adds a line to a test file: no mutant of either.
function repo(tests: Readonly<Record<string, string>> = TESTS): string {
	const root = temporaryFolder();
	const files = { "package.json": '{ "type": "module" }\n', "packages/a/package.json": "{}\n", "packages/a/src/limit.ts": "export const unit = 1;\n", "packages/a/src/notes.ts": "export const note = 1;\n", ...tests };
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		writeFileSync(join(root, path), text);
	}
	git(root, "init", "--quiet", "--initial-branch=main");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "main");
	git(root, "checkout", "--quiet", "-b", "work");
	writeFileSync(join(root, "packages/a/src/limit.ts"), LIMIT);
	writeFileSync(join(root, "packages/a/src/notes.ts"), "// A note.\nexport type Note = number;\nexport const note = 1;\n");
	appendFileSync(join(root, "packages/b/test/b.test.ts"), "export const touched = 1;\n");
	git(root, "commit", "--quiet", "-am", "limit");
	return root;
}

test("a mutant no test catches is named, a caught one is not; the tests run tier by tier in the file's package; the file is back after", () => {
	const root = repo();
	writeFileSync(join(root, "notes.txt"), "an untracked file is no change\n");
	const run = mutate(root);
	assert.equal(run.stderr, "");
	assert.equal(
		run.stdout,
		[
			"survived: packages/a/src/limit.ts:7: export const most = 5; => (deleted)",
			"survived: packages/a/src/limit.ts:7: export const most = 5; => export const most = 6;",
			"survived: packages/a/src/limit.ts:7: export const most = 5; => export const most = 4;",
			"mutate: 12 mutants, 9 caught, 3 survived",
			"",
		].join("\n"),
	);
	assert.equal(run.status, 1);
	// far.test.ts ran where limit.test.ts and other.test.ts both passed (`under`'s 10 made 9 and the three survivors), then once
	// on the unchanged tree, as it caught the 9.
	assert.equal(readFileSync(join(root, "far.ran"), "utf8"), "xxxxx");
	assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
});

test("a test, a declaration, a package's test helper and the example config are not mutated, only the branch's own code is", () => {
	// Nothing reads any of them here, so a mutant of one would survive and be named; the root test is outside a package's test/.
	const root = repo();
	appendFileSync(join(root, "packages/a/test/helper.ts"), "export const extra = 2 > 1;\n");
	writeFileSync(join(root, "arthur.config.example.ts"), "export default { most: 5 > 1 };\n");
	mkdirSync(join(root, "test"));
	writeFileSync(join(root, "test/root.test.ts"), "export const ran = 2 > 1;\n");
	writeFileSync(join(root, "packages/a/src/limit.d.ts"), "export declare const most: 5;\n");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "helper, example, root test and declaration");
	const run = mutate(root);
	assert.equal(run.stderr, "");
	assert.equal(run.stdout.split("\n").filter((line) => !line.startsWith("survived: packages/a/src/limit.ts:")).join("\n"), "mutate: 12 mutants, 9 caught, 3 survived\n");
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
});

test("--max caps the mutants run and says how many were not, 100 without it; a wrong argument is the usage", () => {
	const root = repo();
	const capped = mutate(root, "--max", "2");
	assert.deepEqual([capped.stdout, capped.status], ["mutate: 2 mutants, 2 caught, 0 survived; 10 not run (--max 2)\n", 0]);
	for (const args of [["--max", "0"], ["--max", "x"], ["--max"], ["--max", "1", "2"], ["--min", "1"], ["2"]]) {
		const wrong = mutate(root, ...args);
		assert.deepEqual([wrong.stdout, wrong.stderr, wrong.status], ["", "mutate: usage: npm run mutate [-- --max <n>]\n", 2], args.join(" "));
	}
	for (const [cap, left] of [["1", 11], ["9", 3]] as const) {
		const cut = late(root, [0, 1_500_000], "--max", cap);
		assert.deepEqual([cut.stdout, cut.stderr, cut.status], [`mutate: 0 mutants, 0 caught, 0 survived; ${cap} not run (time); ${left} not run (--max ${cap})\n`, "", 0], `--max ${cap} is a cap`);
	}
	// Without --max, the 100 the review gate needs (AR0696); the deadline at once runs none of them.
	writeFileSync(join(root, "packages/a/src/many.ts"), Array.from({ length: 15 }, (_, n) => `export const over${n} = ${n} > 3;\n`).join(""));
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "many");
	const most = late(root, [0, 1_500_000]);
	assert.deepEqual([most.stdout, most.stderr, most.status], ["mutate: 0 mutants, 0 caught, 0 survived; 100 not run (time); 3 not run (--max 100)\n", "", 0]);
	assert.equal(existsSync(join(root, "far.ran")), false);
});

test("at the deadline no mutant starts, and the summary counts those left as not run (time), before --max's", () => {
	// first.ts has no test, so a mutant of it that started would survive unseen by a test.
	const root = repo();
	writeFileSync(join(root, "first.ts"), "export const one = 1;\n");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "first");
	const all = late(root, [0, 1_500_000]);
	assert.deepEqual([all.stdout, all.stderr, all.status], ["mutate: 0 mutants, 0 caught, 0 survived; 16 not run (time)\n", "", 0]);
	const capped = late(root, [0, 1_500_000], "--max", "2");
	assert.deepEqual([capped.stdout, capped.status], ["mutate: 0 mutants, 0 caught, 0 survived; 2 not run (time); 14 not run (--max 2)\n", 0]);
	const before = late(root, [0, 1_499_999, 1_500_000], "--max", "2");
	assert.deepEqual([before.stdout, before.status], ["survived: first.ts:1: hunk reverted to the base\nmutate: 1 mutants, 0 caught, 1 survived; 1 not run (time); 14 not run (--max 2)\n", 1]);
	assert.equal(existsSync(join(root, "far.ran")), false);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
});

test("a run the deadline cut goes on where it stopped on the same commit and --max, its summary counting every call; else starts over", () => {
	// first.ts has no test, so its one hunk's revert, the run's first mutant, survives; the second, limit.ts's, is caught.
	const root = repo();
	writeFileSync(join(root, "first.ts"), "export const one = 1;\n");
	git(root, "add", "--all");
	// In one commit with limit.ts, so the two files take turns.
	git(root, "commit", "--quiet", "--amend", "--no-edit");
	const progress = join(root, git(root, "rev-parse", "--git-path", "mutate-resume.json"));
	const survivor = "survived: first.ts:1: hunk reverted to the base\n";
	const none = "mutate: 0 mutants, 0 caught, 0 survived; 16 not run (time)\n";
	const cut = (...args: string[]) => late(root, [0, 1_499_999, 1_500_000], ...args);
	const clean = () => {
		assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
		assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
	};
	const first = cut();
	assert.deepEqual([first.stdout, first.stderr, first.status], [`${survivor}mutate: 1 mutants, 0 caught, 1 survived; 15 not run (time)\n`, "", 1]);
	// A call the deadline cuts before any mutant keeps the total.
	const idle = late(root, [0, 1_500_000]);
	assert.deepEqual([idle.stdout, idle.stderr, idle.status], [`${survivor}mutate: 1 mutants, 0 caught, 1 survived; 15 not run (time)\n`, "", 1]);
	const rest = mutate(root);
	const whole = mutate(root);
	assert.match(rest.stdout, /^survived: first\.ts:1: hunk reverted to the base\n(survived: .*\n)*mutate: 16 mutants, \d+ caught, \d+ survived\n$/);
	assert.deepEqual([rest.stdout, rest.stderr, rest.status], [whole.stdout, whole.stderr, whole.status]);
	clean();
	// A run that finished leaves nothing to resume.
	assert.equal(existsSync(progress), false);
	assert.equal(late(root, [0, 1_500_000]).stdout, none);

	// --max is part of the key: a capped run goes on at its cap and keeps its count, so the gate still refuses it.
	assert.equal(cut("--max", "2").stdout, `${survivor}mutate: 1 mutants, 0 caught, 1 survived; 1 not run (time); 14 not run (--max 2)\n`);
	// One mutant left is saved too.
	assert.equal(late(root, [0, 1_500_000], "--max", "2").stdout, `${survivor}mutate: 1 mutants, 0 caught, 1 survived; 1 not run (time); 14 not run (--max 2)\n`);
	const capped = mutate(root, "--max", "2");
	assert.deepEqual([capped.stdout, capped.status], [`${survivor}mutate: 2 mutants, 1 caught, 1 survived; 14 not run (--max 2)\n`, 1]);
	cut();
	assert.equal(late(root, [0, 1_500_000], "--max", "2").stdout, "mutate: 0 mutants, 0 caught, 0 survived; 2 not run (time); 14 not run (--max 2)\n");
	clean();

	// A new commit starts over.
	cut();
	git(root, "commit", "--quiet", "--allow-empty", "-m", "empty");
	assert.equal(late(root, [0, 1_500_000]).stdout, none);
	cut();
	const key = JSON.parse(readFileSync(progress, "utf8"));
	// At the limit: every mutant tried is what a finished run counts, and nothing is left to save.
	writeFileSync(progress, JSON.stringify({ ...key, tried: 16 }));
	assert.equal(late(root, [0, 1_500_000]).stdout, `${survivor}mutate: 16 mutants, 15 caught, 1 survived\n`);
	assert.equal(existsSync(progress), false);
	// A broken or hand-edited file, or another key's, starts over.
	const other = { head: ["0".repeat(40)], base: ["0".repeat(40)], max: [2], tried: [17, -1, 1.5, "1"], survivors: ["x", [1], [survivor.trim(), survivor.trim()]] };
	const rows = [
		"{",
		"null",
		"5",
		...Object.entries(other).flatMap(([field, values]) => values.map((value) => JSON.stringify({ ...key, [field]: value }))),
	];
	for (const row of rows) {
		writeFileSync(progress, row);
		const run = late(root, [0, 1_500_000]);
		assert.deepEqual([run.stdout, run.stderr, run.status], [none, "", 0], row);
	}
	clean();
});

test("a mutant whose tests the deadline cuts is not run, not caught; its file is back, its tests and the processes they left stopped, their TMPDIR gone", async (t) => {
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": BLOCKS });
	const outside = outsider(t);
	// The deadline 2 s away as the first mutant's same-name test starts, which blocks until it.
	const run = late(root, [0, 1_498_000]);
	assert.deepEqual([run.stdout, run.stderr, run.status], ["mutate: 0 mutants, 0 caught, 0 survived; 12 not run (time)\n", "", 0]);
	assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
	noScratch(root);
	await until("the blocked test process gone", () => {
		try {
			process.kill(Number(readFileSync(join(root, "blocked.pid"), "utf8")), 0);
			return false;
		} catch {
			return true;
		}
	});
	await noneLeft(root, outside);
});

test("a deadline reached after a mutant's first tier passed starts none of its other tiers: the mutant is not run", () => {
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": `${HEAD}test("passes", () => {});\n` });
	// Reads: the deadline, the first mutant's start, its first tier (500 s left), its second (none left).
	const run = late(root, [0, 500_000, 1_000_000, 1_500_000]);
	assert.deepEqual([run.stdout, run.stderr, run.status], ["mutate: 0 mutants, 0 caught, 0 survived; 12 not run (time)\n", "", 0]);
	assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
});

test("a test run SIGKILLed with RUN_MS or more left, as a hang at RUN_MS is, counts as caught, not cut by the deadline", () => {
	// The same-name test kills its runner, as spawn's RUN_MS timeout does: 25 minutes before the deadline, then exactly RUN_MS.
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": `${HEAD}test("killed", () => void (${MUTATED} && process.kill(process.ppid, "SIGKILL")));\n` });
	for (const run of [mutate(root, "--max", "2"), late(root, [0, 900_000], "--max", "2")])
		assert.deepEqual([run.stdout, run.stderr, run.status], ["mutate: 2 mutants, 2 caught, 0 survived; 10 not run (--max 2)\n", "", 0]);
	assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
});

test("a test that only fails, not SIGKILLed, counts as caught with less than RUN_MS left to the deadline", () => {
	const run = late(repo(), [0, 1_000_000], "--max", "2");
	assert.deepEqual([run.stdout, run.stderr, run.status], ["mutate: 2 mutants, 2 caught, 0 survived; 10 not run (--max 2)\n", "", 0]);
});

test("a test that fails without any mutant is refused, not counted as catching: the failing files are named, no count is printed, the file is back", () => {
	const refused = (root: string, ...named: string[]) => {
		const run = mutate(root);
		const why = `mutate: refused: these tests fail without any mutant, so they prove none caught: ${named.map((name) => `packages/a/test/${name}`).join(", ")}; make them pass under npm run mutate, commit, and run it again\n`;
		assert.deepEqual([run.stdout, run.stderr, run.status], ["", why, 2]);
		assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
		assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
		assert.deepEqual(readdirSync(tmpdir()).filter((name) => name.startsWith("arthur-mutate-")), []);
	};
	refused(repo({ ...TESTS, "packages/a/test/limit.test.ts": `${HEAD}test("fails", () => assert.fail("always"));\n` }), "limit.test.ts");
	// The same-name test passes. Of its importers, run together: one fails, one ends its process, one declares its failing test
	// in a helper, so node reports the helper's path, and other.test.ts passes unchanged, so it is not named.
	const imports = 'import * as limit from "../src/limit.ts";\n';
	refused(
		repo({
			...TESTS,
			"packages/a/test/limit.test.ts": `${HEAD}test("passes", () => {});\n`,
			"packages/a/test/bad.test.ts": `${HEAD}${imports}test("fails", () => assert.fail("always"));\n`,
			"packages/a/test/crash.test.ts": `${imports}process.exit(3);\n`,
			"packages/a/test/helped.test.ts": `${imports}import { make } from "./make.ts";\nmake();\n`,
			"packages/a/test/make.ts": `${HEAD}export const make = () => test("fails", () => assert.fail("always"));\n`,
		}),
		"bad.test.ts",
		"crash.test.ts",
		"helped.test.ts",
	);
	// One failing file of those run together is the only one named.
	const passes = `${HEAD}test("passes", () => {});\n`;
	refused(repo({ ...TESTS, "packages/a/test/limit.test.ts": passes, "packages/a/test/bad.test.ts": `${HEAD}${imports}test("fails", () => assert.fail("always"));\n` }), "bad.test.ts");
});

test("the unchanged run is of the tree without the mutant, with a TMPDIR of its own, and made once per test file in a call", () => {
	// Each test notes its run: of the branch's tree or a mutant's, and whether its TMPDIR is mutate's. limit.test.ts catches each
	// mutant of limit.ts; for one of more.ts it passes and other.test.ts, run with it, catches.
	const MORE = "export const more = 1;\n";
	const notes = (name: string, own: string) => `${HEAD}import { tmpdir } from "node:os";\nimport * as more from "../src/more.ts";\nconst read = (file) => readFileSync(new URL(\`../src/\${file}\`, import.meta.url), "utf8");\ntest("notes", () => {\n\tconst tree = read("limit.ts") === ${JSON.stringify(LIMIT)} && read("more.ts") === ${JSON.stringify(MORE)} ? "unchanged" : "mutant";\n\tappendFileSync(new URL("../../../runs.log", import.meta.url), \`${name} \${tree} \${tmpdir().includes("arthur-mutate-")}\\n\`);\n\tassert.equal(read("${own}"), ${JSON.stringify(own === "more.ts" ? MORE : LIMIT)});\n});\n`;
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": notes("limit", "limit.ts"), "packages/a/test/other.test.ts": notes("other", "more.ts") });
	writeFileSync(join(root, "packages/a/src/more.ts"), MORE);
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "--amend", "--no-edit");
	const run = mutate(root, "--max", "4");
	assert.deepEqual([run.stdout, run.stderr, run.status], ["mutate: 4 mutants, 4 caught, 0 survived; 12 not run (--max 4)\n", "", 0]);
	const mutant = (name: string) => `${name} mutant true`;
	assert.deepEqual(readFileSync(join(root, "runs.log"), "utf8").trim().split("\n").sort(), [
		...[1, 2, 3, 4].map(() => mutant("limit")),
		"limit unchanged true",
		mutant("other"),
		mutant("other"),
		"other unchanged true",
	]);
});

test("the unchanged run's time counts toward the deadline: cut by it, the mutant is not run, neither caught nor refused", () => {
	// The same-name test fails a mutant and never ends on the unchanged tree.
	const blocks = `${HEAD}test("t", async () => {\n\tif (${MUTATED}) assert.fail("caught");\n\tawait new Promise(() => setInterval(() => {}, 1000));\n});\n`;
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": blocks });
	// Reads: the deadline, the mutant's start, its tier, the unchanged run: with no time left, then with 2 s.
	for (const last of [1_500_000, 1_498_000]) {
		const run = late(root, [0, 0, 0, last]);
		assert.deepEqual([run.stdout, run.stderr, run.status], ["mutate: 0 mutants, 0 caught, 0 survived; 12 not run (time)\n", "", 0], String(last));
		assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
	}
});

test("a capped run takes one commit's mutants round-robin, the files' first, then each file's hunks' in turn, so it reaches every changed file", () => {
	// Package c has no tests, so each of its mutants survives and is named, in the order the run takes them.
	const root = repo({ ...TESTS, "packages/c/package.json": "{}\n", "packages/c/src/one.ts": "export const a = 1;\nexport const b = 2;\nexport const c = 3;\nexport const d = 4;\n" });
	writeFileSync(join(root, "packages/c/src/one.ts"), "export const a = 10;\nexport const b = 2;\nexport const c = 3;\nexport const d = 40;\n");
	writeFileSync(join(root, "packages/c/src/two.ts"), "export const e = 5;\n");
	git(root, "add", "--all");
	// Amended into the branch's one commit: an older one's mutants would come after these.
	git(root, "commit", "--quiet", "--amend", "--no-edit");
	const run = mutate(root, "--max", "5");
	assert.equal(
		run.stdout,
		[
			"survived: packages/c/src/one.ts:1: hunk reverted to the base",
			"survived: packages/c/src/two.ts:1: hunk reverted to the base",
			"survived: packages/c/src/one.ts:4: hunk reverted to the base",
			"mutate: 5 mutants, 2 caught, 3 survived; 19 not run (--max 5)",
			"",
		].join("\n"),
	);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
});

test("a run takes the newest commit's hunks first, round-robin within it, then each older commit's, and a hunk that only deletes last", () => {
	// Package c has no tests, so each of its mutants survives and is named, in the order the run takes them.
	const root = repo({ ...TESTS, "packages/c/package.json": "{}\n", "packages/c/src/old.ts": "export const keep = 1;\nexport const gone = 2;\n" });
	const put = (file: string, text: string) => writeFileSync(join(root, "packages/c/src", file), text);
	put("one.ts", "export const a = 1;\nexport const b = 2;\n");
	put("two.ts", "export const c = 3;\n");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "-m", "first");
	// The second commit's line is in one hunk with the first's; its clock is behind the first's, the history is what counts.
	put("one.ts", "export const a = 1;\nexport const b = 20;\n");
	put("three.ts", "export const d = 4;\n");
	put("old.ts", "export const keep = 1;\n");
	git(root, "add", "--all");
	execFileSync("git", ["commit", "--quiet", "-m", "second"], { cwd: root, env: { ...process.env, GIT_COMMITTER_DATE: "2000-01-01T00:00:00Z" } });
	const capped = mutate(root, "--max", "15");
	const taken = Array.from(capped.stdout.matchAll(/^survived: packages\/c\/src\/(\w+)\.ts:/gm), (m) => m[1]);
	assert.deepEqual([taken, capped.stderr], [["one", "three", "one", "three", "one", "three", "one", "three", "one", "one", "one", "two", "two", "two", "two"], ""]);
	assert.match(capped.stdout, /\nmutate: 15 mutants, 0 caught, 15 survived; 13 not run \(--max 15\)\n$/);
	const whole = mutate(root);
	assert.match(whole.stdout, /\nsurvived: packages\/c\/src\/old\.ts:2: hunk reverted to the base\nmutate: 28 mutants, \d+ caught, \d+ survived\n$/);
});

test("a commit ranks by the history: a child whose clock is behind its parent's still comes first", () => {
	// X's two children, Y on work and Z on a side branch, merged; by the clocks alone Z is older than its parent X.
	const root = repo({ ...TESTS, "packages/c/package.json": "{}\n", "packages/c/src/keep.ts": "export const keep = 1;\n" });
	const dated = (year: number, ...args: string[]) => execFileSync("git", args, { cwd: root, env: { ...process.env, GIT_COMMITTER_DATE: `${year}-01-01T00:00:00Z` } });
	const add = (name: string, year: number) => {
		writeFileSync(join(root, `packages/c/src/${name}.ts`), `export const ${name} = 1;\n`);
		git(root, "add", "--all");
		dated(year, "commit", "--quiet", "-m", name);
	};
	add("x", 2031);
	git(root, "checkout", "--quiet", "-b", "side");
	add("z", 2000);
	git(root, "checkout", "--quiet", "work");
	add("y", 2032);
	dated(2033, "merge", "--quiet", "--no-ff", "-m", "side", "side");
	const run = mutate(root, "--max", "12");
	assert.deepEqual(Array.from(run.stdout.matchAll(/^survived: packages\/c\/src\/(\w+)\.ts:/gm), (m) => m[1]).slice(8), ["x", "x", "x", "x"]);
});

test("a capped run takes a new file's mutants in an order their text fixes, its revert first, so they spread over all its lines", () => {
	// Package c has no tests, so each of wide.ts's mutants survives and is named; limit.ts's 12 take the cap's other half.
	const root = repo({ ...TESTS, "packages/c/package.json": "{}\n", "packages/c/src/keep.ts": "export const keep = 1;\n" });
	const size = 45;
	writeFileSync(join(root, "packages/c/src/wide.ts"), Array.from({ length: size }, (_, n) => `export const v${n} = ${n} > 3;\n`).join(""));
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "--amend", "--no-edit");
	const first = mutate(root, "--max", "24");
	const again = mutate(root, "--max", "24");
	assert.equal(first.stderr, "");
	assert.equal(again.stdout, first.stdout);
	const named = first.stdout.split("\n").filter((line) => line.startsWith("survived: packages/c/src/wide.ts:"));
	assert.equal(named[0], "survived: packages/c/src/wide.ts:1: hunk reverted to the base");
	assert.equal(named.length, 12);
	const lines = named.slice(1).map((line) => Number(/^survived: packages\/c\/src\/wide\.ts:(\d+): /.exec(line)?.[1]));
	assert.ok(lines.some((line) => line <= size / 3), `a mutant of the first third: ${lines.join(", ")}`);
	assert.ok(lines.some((line) => line > (2 * size) / 3), `a mutant of the last third: ${lines.join(", ")}`);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
});

// AR0873: a review's job repeats none of the worker's mutants where it can.
test("a review's run takes the next --max mutants, or the last --max where fewer are left, and says which, also as it goes on after a cut; a worker's and one outside a job take the first", (t) => {
	const root = repo({ ...TESTS, "packages/c/package.json": "{}\n", "packages/c/src/keep.ts": "export const keep = 1;\n" });
	// limit.ts back as main holds it: the only mutants are ten.ts's, and package c has no tests, so each is named, in the run's order.
	writeFileSync(join(root, "packages/a/src/limit.ts"), "export const unit = 1;\n");
	writeFileSync(join(root, "packages/c/src/ten.ts"), "export const a = 1;\nexport const b = 3;\nexport const c = 5;\n");
	git(root, "add", "--all");
	git(root, "commit", "--quiet", "--amend", "--no-edit");
	const all = mutate(root).stdout.split("\n").filter((line) => line.startsWith("survived: "));
	assert.equal(all.length, 10);
	// A run of `cap` starts after the first `from` and, when that is not the first, says so.
	const starts = (cap: number, from: number) => {
		const run = mutate(root, "--max", String(cap));
		const taken = all.slice(from, from + cap);
		const which = from > 0 ? `mutate: a review's run, mutants ${from + 1} to ${from + cap} of 10\n` : "";
		const summary = `mutate: ${taken.length} mutants, 0 caught, ${taken.length} survived${10 > cap ? `; ${10 - cap} not run (--max ${cap})` : ""}\n`;
		assert.deepEqual([run.stdout, run.stderr, run.status], [`${which}${taken.join("\n")}\n${summary}`, "", 1], `${process.env.ARTHUR_JOB} --max ${cap}`);
	};
	t.after(() => delete process.env.ARTHUR_JOB);
	process.env.ARTHUR_JOB = "/home/acme/.arthur/jobs/2026-01-01-review-0a1b2c3d";
	// After the first --max, with more than or just --max left; then the last --max; then all of them, as there are at most --max.
	for (const [cap, from] of [[3, 3], [5, 5], [6, 4], [9, 1], [10, 0], [11, 0]] as const) starts(cap, from);

	// A cut run of a review goes on in its own range, after the mutant it tried.
	const cut = late(root, [0, 1_499_999, 1_500_000], "--max", "3");
	assert.deepEqual([cut.stdout, cut.stderr], [`mutate: a review's run, mutants 4 to 6 of 10\n${all[3]}\nmutate: 1 mutants, 0 caught, 1 survived; 2 not run (time); 7 not run (--max 3)\n`, ""]);
	starts(3, 3);

	for (const id of ["worker-0a1b2c3d", "review-0a1b2c3d-worker-4e5f6a7b"]) {
		process.env.ARTHUR_JOB = `/home/acme/.arthur/jobs/2026-01-01-${id}`;
		starts(3, 0);
	}
	delete process.env.ARTHUR_JOB;
	starts(3, 0);
});

test("a signal mid-run writes the file's bytes back, stops the running tests and the processes they left, and removes their TMPDIR", async (t) => {
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": BLOCKS });
	const outside = outsider(t);
	const [file, pid] = [join(root, "packages/a/src/limit.ts"), join(root, "blocked.pid")];
	const child = spawn(process.execPath, [MUTATE], { cwd: root, stdio: "ignore" });
	const exited = once(child, "exit");
	await until("the first mutant written and its test running", () => existsSync(pid) && readFileSync(file, "utf8") === "export const unit = 1;\n");
	child.kill("SIGTERM");
	assert.deepEqual(await exited, [143, null]);
	assert.equal(readFileSync(file, "utf8"), LIMIT);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
	noScratch(root);
	await until("the blocked test process gone", () => {
		try {
			process.kill(Number(readFileSync(pid, "utf8")), 0);
			return false;
		} catch {
			return true;
		}
	});
	await noneLeft(root, outside);
});

test("a signal writes the file back before it clears the test run's TMPDIR, so a SIGKILL during a long clear leaves the tree whole", async (t) => {
	const blocks = `${HEAD}test("blocks", async () => {\n\twriteFileSync(new URL("../../../blocked.pid", import.meta.url), String(process.pid));\n\tawait new Promise(() => setInterval(() => {}, 1000));\n});\n`;
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": blocks });
	// The `chmod` clear runs first hangs, as a long clear does, its pid in `chmod.pid` beside it once it runs.
	const bin = temporaryFolder();
	writeFileSync(join(bin, "chmod"), '#!/bin/sh\necho $$ > "$0.pid"\nexec sleep 600\n', { mode: 0o755 });
	t.after(() => {
		try {
			process.kill(Number(readFileSync(join(bin, "chmod.pid"), "utf8")), "SIGKILL");
		} catch {} // No hang started.
	});
	const file = join(root, "packages/a/src/limit.ts");
	const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, TMPDIR: temporaryFolder() };
	const child = spawn(process.execPath, [MUTATE], { cwd: root, env, stdio: "ignore" });
	// A mutant whose test runs end at once would else clear on through the hanging `chmod`, keeping this test's file alive 600 s a mutant.
	t.after(() => child.kill("SIGKILL"));
	const exited = once(child, "exit");
	await until("the first mutant written and its test running", () => existsSync(join(root, "blocked.pid")) && readFileSync(file, "utf8") === "export const unit = 1;\n");
	child.kill("SIGTERM");
	await until("the clear hanging", () => existsSync(join(bin, "chmod.pid")));
	assert.equal(readFileSync(file, "utf8"), LIMIT, "the file is back as the clear starts");
	child.kill("SIGKILL");
	assert.deepEqual(await exited, [null, "SIGKILL"]);
	assert.equal(readFileSync(file, "utf8"), LIMIT);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
});

test("a test run's TMPDIR that cannot be removed is named on stderr; the run goes on, the file is back and the summary is printed", { skip: process.getuid?.() === 0 && "root removes anything" }, (t) => {
	// Once the unchanged run has noted itself in `proven`, the next mutant's test closes the folder mutate makes each run's
	// TMPDIR in, so that TMPDIR cannot leave it, and fails.
	const parent = temporaryFolder();
	t.after(() => chmodSync(parent, 0o755));
	const closes = `${HEAD}import { chmodSync, existsSync } from "node:fs";\ntest("closes", () => {\n\tconst proven = new URL("../../../proven", import.meta.url);\n\tif (!(${MUTATED})) return writeFileSync(proven, "");\n\tif (existsSync(proven)) chmodSync(${JSON.stringify(parent)}, 0o555);\n\tassert.fail("caught");\n});\n`;
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": closes });
	const run = spawnSync(process.execPath, [MUTATE, "--max", "2"], { cwd: root, env: { ...process.env, TMPDIR: parent }, encoding: "utf8" });
	assert.deepEqual([run.stdout, run.status], ["mutate: 2 mutants, 2 caught, 0 survived; 10 not run (--max 2)\n", 0], run.stderr);
	assert.match(run.stderr, new RegExp(`^mutate: ${parent}/arthur-mutate-\\w{6} is left: EACCES`));
	assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
});

test("NODE_OPTIONS' test reporters are left out of a test run, its other options are not: the counts are as without them", () => {
	// Each run of the same-name test notes whether the --import NODE_OPTIONS names reached it.
	const notes = `${TESTS["packages/a/test/limit.test.ts"]}appendFileSync(new URL("../../../marks.log", import.meta.url), \`\${globalThis.marked};\`);\n`;
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": notes });
	const [marks, mark] = [join(root, "marks.log"), join(temporaryFolder(), "a mark.mjs")];
	writeFileSync(mark, "globalThis.marked = true;\n");
	const counts = (options: string | undefined) => {
		rmSync(marks, { force: true });
		const run = spawnSync(process.execPath, [MUTATE, "--max", "2"], { cwd: root, env: { ...process.env, NODE_OPTIONS: options }, encoding: "utf8" });
		return [run.stdout, run.stderr, run.status];
	};
	const without = counts(undefined);
	assert.deepEqual(without, ["mutate: 2 mutants, 2 caught, 0 survived; 10 not run (--max 2)\n", "", 0]);
	const annotations = JSON.stringify(join(import.meta.dirname, "github-annotations.ts"));
	for (const reporters of [
		// As ci.yml sets them.
		`--test-reporter=spec --test-reporter-destination=stdout --test-reporter=${annotations} --test-reporter-destination=stdout`,
		// One with no destination, and names and values written the other ways node takes them.
		"--test_reporter spec",
		'"--test-reporter=dot" --test_reporter_destination "stdout" --test_reporter=spec --test_reporter_destination=stdout',
	]) {
		// The other options follow the reporters, as node reads none past a value left behind; the title is one word, its quote
		// escaped, whatever it looks like.
		assert.deepEqual(counts(`${reporters} --import=${JSON.stringify(mark)} --title="a \\" --test-reporter b"`), without, reporters);
		assert.match(readFileSync(marks, "utf8"), /^(true;)+$/, reporters);
	}
});

test("a tree with an uncommitted change to a tracked file, staged or not, is refused and left as it is", () => {
	const root = repo();
	const file = join(root, "packages/a/src/limit.ts");
	appendFileSync(file, "// unsaved\n");
	for (const stage of [false, true]) {
		if (stage) git(root, "add", "--all");
		const run = mutate(root);
		assert.deepEqual([run.stdout, run.stderr, run.status], ["", "mutate: refused: the tree has uncommitted changes to tracked files; commit them first\n", 2]);
		assert.equal(readFileSync(file, "utf8"), `${LIMIT}// unsaved\n`);
	}
	assert.equal(existsSync(join(root, "far.ran")), false);
});

// This host's Landlock ABI, 0 off Linux, and why a test run's signal scope cannot be tried here: below ABI 6, Linux 6.12 (AR0821).
const abi = process.platform === "linux" ? Number(spawnSync("python3", ["-I", "-c", "from ctypes import CDLL, c_long as n; print(CDLL(None).syscall(n(444), n(0), n(0), n(1)))"], { encoding: "utf8" }).stdout) : 0;
const unscoped = abi >= 6 ? undefined : `Landlock ABI ${abi} has no signal scoping`;
// The real python3, which a test's shim runs past the shim first on PATH; on Linux, where mutate runs its tests through it.
const PYTHON = process.platform === "linux" ? spawnSync("sh", ["-c", 'readlink -f "$(command -v python3)"'], { encoding: "utf8" }).stdout.trim() : "";
const REFUSED = "/bin/sh: 1: kill: Operation not permitted\n";

// A same-name test that, on a mutant's tree or as `when` says, sends SIGTERM to `pid`, a process outside its test run, notes in
// `signal.log` what kill said, a line, and passes only when the signal went.
function signals(pid: number, when = MUTATED): string {
	return `${HEAD}import { execSync } from "node:child_process";\ntest("signals outside", () => {\n\tif (!(${when})) return;\n\tconst said = execSync("kill -TERM ${pid} 2>&1 && echo signalled || true", { encoding: "utf8" }).trim();\n\tappendFileSync(new URL("../../../signal.log", import.meta.url), \`\${said}\\n\`);\n\tassert.equal(said, "signalled");\n});\n`;
}

// python3 first on PATH for the rest of the test: the real one, with `from` in the script it runs replaced by `to`; a script
// without `from` fails, so no test run starts.
function shim(t: TestContext): (from: string, to: string) => void {
	const bin = temporaryFolder();
	const path = process.env.PATH;
	t.after(() => void (process.env.PATH = path));
	process.env.PATH = [bin, path].join(delimiter);
	return (from, to) => writeFileSync(join(bin, "python3"), `#!${PYTHON} -I\nimport os, sys\nargs = sys.argv[1:]\nif ${JSON.stringify(from)} not in args[2]: sys.exit("python3 shim: no " + ${JSON.stringify(from)})\nargs[2] = args[2].replace(${JSON.stringify(from)}, ${JSON.stringify(to)})\nos.execv(sys.executable, [sys.executable, *args])\n`, { mode: 0o755 });
}

test("each test run has a Landlock domain of its own: a mutant's test that signals a process outside it gets Operation not permitted and is caught; that process runs on", { skip: unscoped }, (t) => {
	const outside = outsider(t);
	// A ctypes.py in the checkout, which python3 -I never loads, would end the scope's script before node runs, as a pass.
	const root = repo({ ...TESTS, "ctypes.py": "raise SystemExit(0)\n", "packages/a/test/limit.test.ts": signals(outside) });
	const run = mutate(root, "--max", "2");
	assert.deepEqual([run.stdout, run.stderr, run.status], ["mutate: 2 mutants, 2 caught, 0 survived; 10 not run (--max 2)\n", "", 0]);
	assert.equal(readFileSync(join(root, "signal.log"), "utf8"), REFUSED.repeat(2));
	assert.equal(runs(outside), true);
	assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
});

test("the unchanged run has the same Landlock domain: a test that signals a process outside its run fails there, and is refused", { skip: unscoped }, (t) => {
	const outside = outsider(t);
	const run = mutate(repo({ ...TESTS, "packages/a/test/limit.test.ts": signals(outside, "true") }), "--max", "1");
	assert.match(run.stderr, /^mutate: refused: these tests fail without any mutant, so they prove none caught: packages\/a\/test\/limit\.test\.ts; /);
	assert.deepEqual([run.stdout, run.status, runs(outside)], ["", 2, true]);
});

// A job's sandbox is a domain that handles the file system: python3 runs its arguments in one that allows links into another
// folder everywhere. A domain nested in it that does not allow them too refuses them with EXDEV (AR0862).
const SANDBOX = `import ctypes, os, struct, sys
libc, n = ctypes.CDLL(None), ctypes.c_long
refer = 1 << 13
attr = struct.pack("=Q", refer)
ruleset = libc.syscall(n(444), attr, n(len(attr)), n(0))
assert libc.syscall(n(445), n(ruleset), n(1), struct.pack("=Qi", refer, os.open("/", os.O_PATH)), n(0)) == 0
assert libc.prctl(38, 1, 0, 0, 0) == 0 and libc.syscall(n(446), n(ruleset), n(0)) == 0
os.execv(sys.argv[1], sys.argv[1:])
`;

test("inside a sandbox a test run links and renames a file into another folder and listens on TCP, as it does outside mutate", { skip: unscoped }, () => {
	// The same-name test marks `linked` only past every call, so a refused one is no quiet catch.
	const links = `${HEAD}import { once } from "node:events";\nimport { linkSync, mkdirSync, mkdtempSync, renameSync } from "node:fs";\nimport { createServer } from "node:net";\nimport { tmpdir } from "node:os";\nimport { join } from "node:path";\ntest("links", async () => {\n\tconst at = mkdtempSync(join(tmpdir(), "links-"));\n\tmkdirSync(join(at, "other"));\n\twriteFileSync(join(at, "file"), "");\n\tlinkSync(join(at, "file"), join(at, "other", "hard"));\n\trenameSync(join(at, "file"), join(at, "other", "moved"));\n\tconst server = createServer().listen(0, "127.0.0.1");\n\tawait once(server, "listening");\n\tserver.close();\n\tappendFileSync(new URL("../../../linked.log", import.meta.url), "linked\\n");\n});\n`;
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": links });
	const run = spawnSync(PYTHON, ["-I", "-c", SANDBOX, process.execPath, MUTATE, "--max", "1"], { cwd: root, encoding: "utf8" });
	assert.deepEqual([run.stdout, run.stderr, run.status], ["mutate: 1 mutants, 1 caught, 0 survived; 11 not run (--max 1)\n", "", 0]);
	assert.equal(readFileSync(join(root, "linked.log"), "utf8"), "linked\n");
});

test("a test run that fails though each of its files passed is a failed run: its files are named", { skip: process.platform !== "linux" && "the run is made to fail through mutate's python3" }, (t) => {
	const root = repo();
	// Every run's runner exits 1 after its tests, whatever they did.
	shim(t)("os.execv(sys.argv[1], sys.argv[1:])", `os.execv("/bin/sh", ["sh", "-c", '"$@"; exit 1', "sh", *sys.argv[1:]])`);
	const run = mutate(root);
	assert.match(run.stderr, /^mutate: refused: these tests fail without any mutant, so they prove none caught: packages\/a\/test\/limit\.test\.ts; /);
	assert.deepEqual([run.stdout, run.status], ["", 2]);
});

test("the scope follows the kernel's Landlock ABI: from 6 a test run's signal outside is refused; below 6 the run starts unscoped, as before, and it goes", { skip: unscoped }, async (t) => {
	const outside = outsider(t);
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": signals(outside) });
	const python = shim(t);
	const read = "abi = libc.syscall(*wide(444, 0, 0, 1))";
	python(read, "abi = 6");
	assert.equal(mutate(root, "--max", "1").stdout, "mutate: 1 mutants, 1 caught, 0 survived; 11 not run (--max 1)\n");
	assert.equal(readFileSync(join(root, "signal.log"), "utf8"), REFUSED);
	assert.equal(runs(outside), true);
	python(read, "abi = 5");
	assert.equal(mutate(root, "--max", "1").status, 0);
	assert.equal(readFileSync(join(root, "signal.log"), "utf8").split("\n")[1], "signalled");
	await until("the outside process ended by the unscoped run's SIGTERM", () => !runs(outside));
});

test("a signal scope the kernel refuses ends mutate refused before any test runs unscoped; the file is back and the run's TMPDIR gone", { skip: unscoped }, (t) => {
	const outside = outsider(t);
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": signals(outside) });
	// Scope bit 9, which no Landlock ABI knows: the kernel refuses the ruleset, so the domain cannot be set.
	shim(t)("0, 1 << 1)", "0, 1 << 9)");
	const run = mutate(root);
	const why = "mutate: refused: a test run's Landlock signal scope could not be set (python3 exited 125); run mutate where arthur doctor says core signals: ok\n";
	assert.deepEqual([run.stdout, run.stderr, run.status], ["", why, 2]);
	assert.equal(existsSync(join(root, "signal.log")), false, "no test ran");
	assert.equal(runs(outside), true);
	assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
	assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
	assert.deepEqual(readdirSync(tmpdir()).filter((name) => name.startsWith("arthur-mutate-")), []);
});

test("a scope script that fails before it execs node, an import, the ABI read, the ruleset or the exec, ends mutate refused, not every mutant caught", { skip: process.platform !== "linux" && "mutate scopes its test runs on Linux only" }, (t) => {
	const root = repo({ ...TESTS, "packages/a/test/limit.test.ts": `${HEAD}test("runs", () => appendFileSync(new URL("../../../ran.log", import.meta.url), "ran\\n"));\n` });
	const python = shim(t);
	const why = "mutate: refused: a test run's Landlock signal scope could not be set (python3 exited 125); run mutate where arthur doctor says core signals: ok\n";
	const fails: [string, string][] = [
		["import ctypes, os, struct", "import ctypes, os, struct, arthur_no_such_module"],
		["abi = libc.syscall(", "abi = libc.arthur_no_such_call("],
		["os.execv(sys.argv[1],", "os.execv(sys.argv[1] + '-missing',"],
		// The ruleset and its rule are built only from ABI 6.
		...(unscoped === undefined ? ([['struct.pack("=QQQ"', 'struct.pack("=arthur"'], ["libc.syscall(*wide(445, ruleset, 1,", "libc.syscall(*wide(445, ruleset, 9,"]] as [string, string][]) : []),
	];
	for (const [from, to] of fails) {
		python(from, to);
		const run = mutate(root);
		assert.deepEqual([run.stdout, run.stderr, run.status], ["", why, 2], to);
		assert.equal(existsSync(join(root, "ran.log")), false, "no test ran");
		assert.equal(readFileSync(join(root, "packages/a/src/limit.ts"), "utf8"), LIMIT);
		assert.equal(git(root, "status", "--porcelain", "--untracked-files=no"), "");
		assert.deepEqual(readdirSync(tmpdir()).filter((name) => name.startsWith("arthur-mutate-")), []);
	}
	// The same shim with nothing replaced runs the tests: each refusal above came from the change it made.
	python("os.execv(sys.argv[1],", "os.execv(sys.argv[1],");
	assert.equal(mutate(root, "--max", "1").stderr, "");
	assert.equal(readFileSync(join(root, "ran.log"), "utf8"), "ran\n");
});
