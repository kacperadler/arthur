import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkStructure, type Structure } from "./structure.ts";

// The line budget of each package: the number of lines its src/ may hold, up to the next 50. They live here only.
// One budget per line in name order, a blank line after each, so Git merges raises to two neighbours, and two new budgets with an
// existing budget's name sorting between theirs, without a conflict.
const BUDGETS = {
	activity: 350,

	"commit-rules": 184,

	core: 7950,

	"core/testing": 550,

	delivery: 2800,

	develop: 1000,

	discord: 1200,

	docker: 745,

	dokploy: 950,

	findings: 276,

	github: 1288,

	herdr: 250,

	listen: 278,

	machines: 583,

	manage: 1556,

	"marketing-meta": 3850,

	models: 546,

	nvm: 98,

	orchestration: 4100,

	projects: 600,

	"reels-editor": 864,

	resources: 840,

	schedule: 700,

	session: 1150,

	speak: 471,

	stats: 603,

	t3code: 1000,

	telegram: 707,

	umami: 650,

	uptime: 383,

	video: 197,

	youtrack: 733,

};

// The source files allowed in the red zone, 221 to 250 lines, by their path from the root (AR0495): each one's reason is in its
// ticket's Decisions, as a budget raise's is. A file over 250 lines fails listed or not; a listed file at 220 lines or fewer fails
// until it leaves the list. One per line in name order, a blank line after each, as BUDGETS.
const RED_FILES: readonly string[] = [
];

// The fixed waits (sleep, setTimeout, Atomics.wait outside strings and comments) each test file may hold, by its path; a file
// left out may hold none. A test waits with until for the state it asserts; one here waits for nothing to happen. Lower a
// number when its waits go, never raise one. One per line in name order, a blank line after each, as BUDGETS.
const FIXED_WAITS = {
	"packages/core/test/job-control.test.ts": 1,

	"packages/github/test/fake-github.ts": 1,

	"packages/orchestration/test/coordinator.test.ts": 5,

	"packages/orchestration/test/hand-over.test.ts": 1,

	"packages/orchestration/test/inbox.test.ts": 2,

	"packages/orchestration/test/job-states.test.ts": 1,

	"packages/resources/test/feature-caps.test.ts": 1,

	"packages/session/test/compaction.test.ts": 2,

	"packages/session/test/restart-command.test.ts": 2,

	"packages/session/test/restart.test.ts": 18,

	"packages/session/test/service.test.ts": 5,

	"packages/session/test/session.test.ts": 8,

	"packages/session/test/start-notice.test.ts": 1,

	"packages/telegram/test/fake-bot-api.ts": 1,

	"packages/uptime/test/uptime.test.ts": 2,

};

const lines = (count: number) => "export const a = 1;\n".repeat(count);

// A tree that keeps every rule: the core publishes "." and "./testing", one plugin uses both.
const BASE: Readonly<Record<string, string>> = {
	"package.json": JSON.stringify({ name: "arthur", license: "Apache-2.0", devDependencies: { typescript: "^7.0.2" } }),
	"packages/core/package.json": JSON.stringify({
		name: "@arthur/core",
		license: "Apache-2.0",
		dependencies: {},
		exports: { ".": "./src/host.ts", "./testing": "./src/testing.ts" },
	}),
	"packages/core/src/host.ts": "export type Host = { name: string };\n",
	"packages/core/src/testing.ts": 'import type { Host } from "./host.ts";\nexport const fakeHost: Host = { name: "fake" };\n',
	"packages/core/test/host.test.ts": 'import { fakeHost } from "../src/testing.ts";\n',
	"packages/telegram/package.json": JSON.stringify({ name: "@arthur/telegram", license: "Apache-2.0" }),
	"packages/telegram/src/telegram.ts": 'import type { Host } from "@arthur/core";\nimport { readFileSync } from "node:fs";\n',
	"packages/telegram/test/telegram.test.ts": 'import { fakeHost } from "@arthur/core/testing";\nimport "../src/telegram.ts";\n',
};

// `use` on a tree of BASE with `files` over it, removed after; a file given as undefined is left out.
function inTree<T>(files: Readonly<Record<string, string | undefined>>, use: (root: string) => T): T {
	const root = mkdtempSync(join(tmpdir(), "arthur-structure-test-"));
	try {
		for (const [path, text] of Object.entries({ ...BASE, ...files })) {
			if (text === undefined) continue;
			mkdirSync(dirname(join(root, path)), { recursive: true });
			writeFileSync(join(root, path), text);
		}
		return use(root);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
}

function structureOf(
	files: Readonly<Record<string, string | undefined>>,
	budgets: Readonly<Record<string, number>> = { core: 100, "core/testing": 100, telegram: 300 },
	waits: Readonly<Record<string, number>> = {},
	red: readonly string[] = [],
): Structure {
	return inTree(files, (root) => checkStructure(root, budgets, waits, red));
}

const check = (files: Readonly<Record<string, string | undefined>>, budgets?: Readonly<Record<string, number>>, waits?: Readonly<Record<string, number>>) =>
	structureOf(files, budgets, waits).problems;

// The yellow and red files' lines, printed on every run, so the coordinator and the owner see them in the checks' output.
test("the repository keeps every rule", (t) => {
	// Each budget holds up to the next 50, so two branches that add a few lines to one package edit no line here and do not conflict;
	// a raise is written as a multiple of 50.
	const held = Object.fromEntries(Object.entries(BUDGETS).map(([name, budget]) => [name, Math.ceil(budget / 50) * 50]));
	const { problems, zones } = checkStructure(join(import.meta.dirname, ".."), held, FIXED_WAITS, RED_FILES);
	for (const line of zones) t.diagnostic(line);
	assert.deepEqual(problems, []);
	assert.deepEqual(Object.keys(BUDGETS), Object.keys(BUDGETS).toSorted(), "BUDGETS in name order, as arthur plugin new inserts");
	assert.deepEqual(RED_FILES, RED_FILES.toSorted(), "RED_FILES in name order");
});

// The README is a front page (AR0450, AR-D87): at most 120 lines, with one small ```mermaid block GitHub draws; the full diagram is arthur.mmd.
test("the README holds at most 120 lines and one closed mermaid flowchart of at most 40", () => {
	const readme = readFileSync(join(import.meta.dirname, "..", "README.md"), "utf8");
	assert.ok(readme.split("\n").length <= 121, "README.md holds at most 120 lines");
	// \x60 is a backtick, which test/structure.ts would read as the start of a template string.
	const blocks = [...readme.matchAll(/^\x60\x60\x60mermaid\n([\s\S]*?)^\x60\x60\x60$/gm)].map((match) => match[1] ?? "");
	assert.equal(blocks.length, 1, "one ```mermaid block");
	assert.match(blocks[0] ?? "", /^flowchart [^\x60]*$/, "a flowchart, closed before any other fence");
	assert.ok((blocks[0] ?? "").split("\n").length <= 41, "at most 40 lines; the rest is arthur.mmd");
});

// A workflow grants its token only contents: read at the top level and runs each action at a commit: a tag is whatever the action's repository points it at.
test("each CI workflow, .yml or .yaml, grants only contents: read at the top level and pins every action to a commit", () => {
	const folder = join(import.meta.dirname, "..", ".github", "workflows");
	const files = readdirSync(folder).filter((name) => /\.ya?ml$/.test(name));
	assert.notDeepEqual(files, []);
	for (const name of files) {
		const text = readFileSync(join(folder, name), "utf8");
		assert.deepEqual(text.match(/^permissions:\n((?:(?:[ \t].*|#.*)?\n)*)/m)?.[1]?.split("\n").filter((line) => !/^\s*(#|$)/.test(line)), ["  contents: read"], `${name}: the top-level permissions are not exactly contents: read`);
		for (const line of text.match(/\buses:.*/g) ?? []) assert.match(line, /^uses: [^@\s]+@[0-9a-f]{40}(\s|$)/, `${name}: ${line}`);
	}
});

test("a tree that keeps every rule passes, @arthur/core/testing and a type import of the core included", () => {
	assert.deepEqual(check({}), []);
});

test("a runtime dependency in any package.json fails", () => {
	assert.deepEqual(
		check({
			"package.json": JSON.stringify({ name: "arthur", dependencies: { leftpad: "1.0.0" } }),
			"packages/telegram/package.json": JSON.stringify({ name: "@arthur/telegram", peerDependencies: { grammy: "1" } }),
			"packages/core/package.json": JSON.stringify({ name: "@arthur/core", optionalDependencies: { fsevents: "2" } }),
		}).filter((problem) => problem.includes("runtime dependency")),
		[
			"package.json: has dependencies; Arthur has no runtime dependency",
			"packages/core/package.json: has optionalDependencies; Arthur has no runtime dependency",
			"packages/telegram/package.json: has peerDependencies; Arthur has no runtime dependency",
		],
	);
});

test("a dev dependency beyond typescript and @types/node fails, in any package.json", () => {
	assert.deepEqual(
		check({
			"package.json": JSON.stringify({
				name: "arthur",
				license: "Apache-2.0",
				devDependencies: { typescript: "^7.0.2", "@types/node": "^24.19.2", vitest: "3" },
			}),
			"packages/telegram/package.json": JSON.stringify({ name: "@arthur/telegram", license: "Apache-2.0", devDependencies: { "@types/node": "24", sinon: "1" } }),
		}),
		[
			"package.json: has devDependency vitest; dev dependencies are the toolchain only (typescript, @types/node)",
			"packages/telegram/package.json: has devDependency sinon; dev dependencies are the toolchain only (typescript, @types/node)",
		],
	);
});

test("a licence other than Apache-2.0 fails, in the root and in any package.json", () => {
	assert.deepEqual(
		check({
			"package.json": JSON.stringify({ name: "arthur", license: "MIT", devDependencies: { typescript: "^7.0.2" } }),
			"packages/core/package.json": JSON.stringify({ name: "@arthur/core", exports: { ".": "./src/host.ts", "./testing": "./src/testing.ts" } }),
			"packages/telegram/package.json": JSON.stringify({ name: "@arthur/telegram", license: "SEE LICENSE IN ../../LICENSE" }),
		}),
		[
			'package.json: has license "MIT"; every Arthur package is Apache-2.0',
			"packages/core/package.json: has license null; every Arthur package is Apache-2.0",
			'packages/telegram/package.json: has license "SEE LICENSE IN ../../LICENSE"; every Arthur package is Apache-2.0',
		],
	);
});

test("an index.ts, types.ts or utils.ts fails, in src/ and test/ alike", () => {
	assert.deepEqual(
		check({
			"packages/core/src/index.ts": "",
			"packages/telegram/src/bot/types.ts": "",
			"packages/telegram/test/utils.ts": "",
		}),
		[
			"packages/core/src/index.ts: no index.ts, types.ts or utils.ts; name a file after its one job",
			"packages/telegram/src/bot/types.ts: no index.ts, types.ts or utils.ts; name a file after its one job",
			"packages/telegram/test/utils.ts: no index.ts, types.ts or utils.ts; name a file after its one job",
		],
	);
});

test("a class or an enum fails, in src/ and test/ alike", () => {
	assert.deepEqual(
		check({
			"packages/telegram/src/bot.ts": "export class Bot {}\n",
			"packages/telegram/src/anonymous.ts": "export const Bot = class {};\n",
			"packages/telegram/test/fake.ts": "const enum Kind { Text }\n",
		}),
		[
			"packages/telegram/src/anonymous.ts: declares a class; Arthur uses plain functions",
			"packages/telegram/src/bot.ts: declares a class; Arthur uses plain functions",
			"packages/telegram/test/fake.ts: declares an enum; use a union type",
		],
	);
});

test("the words class, enum and an import in a comment or a string pass", () => {
	const text = [
		"// a class Bot would be wrong here, and so would enum Kind",
		'const words = "class Bot { enum Kind }";',
		"const template = `class ${words} {}`;",
		"/* import { bot } from \"@arthur/youtrack\"; */",
		'const quoted = "import \\"@arthur/youtrack\\"";',
		"const className = { class: 1, enum: 2 };",
		"",
	].join("\n");
	assert.deepEqual(check({ "packages/telegram/src/words.ts": text }), []);
});

test("a source file is green up to 200 lines, yellow up to 220 with its line, red up to 250 only when listed, never above", () => {
	const file = "packages/telegram/src/long.ts";
	const listed = [file];
	assert.deepEqual(structureOf({ [file]: lines(200) }), { problems: [], zones: [] });
	assert.deepEqual(structureOf({ [file]: lines(200).trimEnd() }), { problems: [], zones: [] });
	assert.deepEqual(structureOf({ [file]: lines(201) }), { problems: [], zones: [`${file}: 201 lines, yellow (over 200)`] });
	assert.deepEqual(structureOf({ [file]: lines(220) }), { problems: [], zones: [`${file}: 220 lines, yellow (over 200)`] });
	assert.deepEqual(structureOf({ [file]: lines(221) }, undefined, undefined, listed), {
		problems: [],
		zones: [`${file}: 221 lines, red (over 220), listed in RED_FILES`],
	});
	assert.deepEqual(structureOf({ [file]: lines(221) }, undefined, undefined, ["packages/telegram/src/other.ts"]).problems, [
		`${file}: has 221 lines, red (over 220); split it, or list it in RED_FILES in test/structure.test.ts with its reason in the ticket's Decisions`,
		"packages/telegram/src/other.ts: listed in RED_FILES in test/structure.test.ts, but no source file over 220 lines; remove it from the list",
	]);
	assert.deepEqual(structureOf({ [file]: lines(250) }, undefined, undefined, listed), {
		problems: [],
		zones: [`${file}: 250 lines, red (over 220), listed in RED_FILES`],
	});
	assert.deepEqual(structureOf({ [file]: lines(251) }, undefined, undefined, listed), {
		problems: [`${file}: has 251 lines; a source file has at most 250, listed in RED_FILES or not`],
		zones: [],
	});
	assert.deepEqual(check({ [file]: lines(251) }), [`${file}: has 251 lines; a source file has at most 250, listed in RED_FILES or not`]);
});

test("a line counts once per 160 characters begun, toward a file's zone and its package's budget; an empty line or file as written", () => {
	const file = "packages/telegram/src/wide.ts";
	const row = (width: number) => `${"x".repeat(width)}\n`;
	// BASE's packages/telegram/src/telegram.ts holds 2 lines.
	const over = (text: string, budget: number) => check({ [file]: text }, { core: 100, "core/testing": 100, telegram: budget });
	const has = (lines: number, budget: number) => [`packages/telegram: has ${lines} source lines, over its line budget of ${budget}`];
	assert.deepEqual(over(row(160), 3), []);
	assert.deepEqual(over(row(161), 3), has(4, 3));
	assert.deepEqual(over(row(161), 4), []);
	assert.deepEqual(over(row(161).trimEnd(), 4), []);
	assert.deepEqual(over(row(320), 4), []);
	assert.deepEqual(over(row(321), 4), has(5, 4));
	assert.deepEqual(over("\n\n", 4), []);
	assert.deepEqual(over("\n\n\n", 4), has(5, 4));
	assert.deepEqual(over("", 2), []);
	assert.deepEqual(structureOf({ [file]: lines(199) + row(160) }).zones, []);
	assert.deepEqual(structureOf({ [file]: lines(199) + row(161) }).zones, [`${file}: 201 lines, yellow (over 200)`]);
});

test("a file in RED_FILES at 220 lines or fewer, or gone, fails until it leaves the list; a test file is never sized", () => {
	const red = ["packages/telegram/src/long.ts", "packages/telegram/src/gone.ts", "packages/telegram/test/long.test.ts"];
	const files = { "packages/telegram/src/long.ts": lines(220), "packages/telegram/test/long.test.ts": lines(300) };
	assert.deepEqual(structureOf(files, undefined, undefined, red), {
		problems: red.map((path) => `${path}: listed in RED_FILES in test/structure.test.ts, but no source file over 220 lines; remove it from the list`),
		zones: ["packages/telegram/src/long.ts: 220 lines, yellow (over 200)"],
	});
});

test("a package over its line budget, or without one, fails; tests do not count", () => {
	const telegram = { "packages/telegram/src/bot.ts": lines(8), "packages/telegram/test/long.test.ts": lines(50) };
	assert.deepEqual(check(telegram, { core: 1, "core/testing": 2, telegram: 10 }), []);
	assert.deepEqual(check({ ...telegram, "packages/core/src/extra.ts": lines(2) }, { core: 2, "core/testing": 2, telegram: 9 }), [
		"packages/core: has 3 source lines, over its line budget of 2",
		"packages/telegram: has 10 source lines, over its line budget of 9",
	]);
	assert.deepEqual(check({}, { core: 3, "core/testing": 2 }), ["packages/telegram: has no line budget; add one to test/structure.test.ts"]);
});

// The repository's own test, run from a copy of this file in a tree of its own with that one budget for every package there.
test("the repository's budgets hold up to the next 50: that many lines pass, one more fails naming it", () => {
	const read = (name: string) => readFileSync(join(import.meta.dirname, name), "utf8");
	// Not NODE_OPTIONS either: CI's two reporters and destinations there and the child's tap do not pair up, and node exits on that.
	const { NODE_TEST_CONTEXT: _, NODE_OPTIONS: __, ...env } = process.env;
	const run = (budget: number, count: number) =>
		inTree({
			"test/structure.ts": read("structure.ts"),
			"test/structure.test.ts": read("structure.test.ts")
				.replace(/^const BUDGETS = \{\n(?:\t.+,\n\n)*\};$/m, `const BUDGETS = {\n\tcore: ${budget},\n\n\t"core/testing": ${budget},\n\n\ttelegram: ${budget},\n\n};`)
				.replace(/^const RED_FILES: readonly string\[\] = \[\n(?:\t.+,\n\n)*\];$/m, "const RED_FILES: readonly string[] = [\n];"),
			// Beside BASE's one line of source and two of the test kit: `count` of each.
			"packages/core/src/extra.ts": lines(count - 1),
			"packages/core/src/until.ts": lines(count - 2),
		}, (root) => spawnSync(process.execPath, ["--test", "--test-reporter=tap", "--test-name-pattern=^the repository keeps every rule$", "test/structure.test.ts"], { cwd: root, env, encoding: "utf8" }));
	// A budget, and the lines it holds: rounded up to the next 50, a multiple of 50 as written.
	for (const [budget, held] of [[101, 150], [149, 150], [150, 150], [151, 200]] as const) {
		const passed = run(budget, held);
		assert.match(passed.stdout, /^# pass 1$/m, `budget ${budget}: ${passed.stdout}`);
		const failed = run(budget, held + 1);
		assert.equal(failed.status, 1, `budget ${budget}: ${failed.stdout}`);
		const over = `lines, over its line budget of ${held}`;
		assert.ok(failed.stdout.includes(`packages/core: has ${held + 1} source ${over}`), `budget ${budget}: ${failed.stdout}`);
		assert.ok(failed.stdout.includes(`packages/core: its test kit (src/testing.ts, src/test-env.ts, src/fake-agent.ts, src/until.ts) has ${held + 1} ${over}`), `budget ${budget}: ${failed.stdout}`);
	}
});

test("the core's test kit, testing.ts, test-env.ts, fake-agent.ts and until.ts, counts against core/testing alone, and needs that budget", () => {
	const kit = { "packages/core/src/fake-agent.ts": lines(5), "packages/core/src/test-env.ts": lines(3), "packages/core/src/until.ts": lines(1) };
	assert.deepEqual(check(kit, { core: 1, "core/testing": 11, telegram: 300 }), []);
	assert.deepEqual(check(kit, { core: 1, "core/testing": 10, telegram: 300 }), [
		"packages/core: its test kit (src/testing.ts, src/test-env.ts, src/fake-agent.ts, src/until.ts) has 11 lines, over its line budget of 10",
	]);
	assert.deepEqual(check({ "packages/core/src/extra.ts": lines(6) }, { core: 7, "core/testing": 1, telegram: 300 }), [
		"packages/core: its test kit (src/testing.ts, src/test-env.ts, src/fake-agent.ts, src/until.ts) has 2 lines, over its line budget of 1",
	]);
	assert.deepEqual(check({}, { core: 1, telegram: 300 }), [
		"packages/core: has no line budget for its test kit; add core/testing to test/structure.test.ts",
	]);
	assert.deepEqual(check({ "packages/telegram/src/testing.ts": lines(5) }, { core: 1, "core/testing": 2, telegram: 6 }), [
		"packages/telegram: has 7 source lines, over its line budget of 6",
	]);
});

// AR0578: a test waits with the kit's until for the state it asserts.
test("a test file's own until, or a loop that sleeps, fails in a package's test/ and the root's test/ alike; in a string, a comment or src/ it passes", () => {
	const waits = { "test/loop.test.ts": 1, "packages/telegram/test/fake-api.ts": 1 };
	assert.deepEqual(
		check(
			{
				"packages/telegram/test/own.test.ts": "async function until(what, holds) {}\nexport function untilLater() {}\n",
				"packages/telegram/test/arrow.test.ts": "const until = async (what) => what;\n",
				"packages/telegram/test/fake-api.ts": "for (const end = Date.now() + 1000; !done(); await setTimeout(20)) {}\n",
				"test/loop.test.ts": "while (!done()) await sleep(10);\n",
			},
			undefined,
			waits,
		),
		[
			"test/loop.test.ts: has a loop that sleeps; wait with until from @arthur/core/testing",
			"packages/telegram/test/arrow.test.ts: declares its own until; import until from @arthur/core/testing",
			"packages/telegram/test/fake-api.ts: has a loop that sleeps; wait with until from @arthur/core/testing",
			"packages/telegram/test/own.test.ts: declares its own until; import until from @arthur/core/testing",
		],
	);
	const quoted = [
		'import { until } from "@arthur/core/testing";',
		'await until("the reply", () => replied());',
		"// for (;;) await sleep(10), never: function until() {}",
		'const script = "async function until() { while (true) await sleep(10); }";',
		"const child = `for (;;) setTimeout(go, 10); const until = 1;`;",
		"",
	].join("\n");
	const own = "export async function until() {\n\tfor (;;) await sleep(10);\n}\n";
	assert.deepEqual(check({ "packages/telegram/test/quoted.test.ts": quoted, "test/quoted.test.ts": quoted, "packages/telegram/src/wait.ts": own }), []);
});

test("a test file's fixed waits up to its baseline pass, one more fails; a file left out may hold none; strings and comments do not count", () => {
	const quiet = "await sleep(1200);\nsetTimeout(done, 5);\nAtomics.wait(cell, 0, 0, 20);\n// await sleep(1)\nconst child = 'setTimeout(() => {}, 300_000)';\n";
	const files = { "packages/telegram/test/quiet.test.ts": quiet, "test/quiet.test.ts": "await sleep(300);\n" };
	assert.deepEqual(check(files, undefined, { "packages/telegram/test/quiet.test.ts": 3, "test/quiet.test.ts": 1 }), []);
	assert.deepEqual(check(files, undefined, { "packages/telegram/test/quiet.test.ts": 2 }), [
		"test/quiet.test.ts: has 1 fixed waits (sleep, setTimeout, Atomics.wait), over its baseline of 0 in test/structure.test.ts; wait for the state with until",
		"packages/telegram/test/quiet.test.ts: has 3 fixed waits (sleep, setTimeout, Atomics.wait), over its baseline of 2 in test/structure.test.ts; wait for the state with until",
	]);
});

test("a plugin imports no other plugin, no core internal and no path outside its package", () => {
	const text = [
		'import { bot } from "@arthur/youtrack";',
		'import type { Issue } from "@arthur/youtrack";',
		'import type { Host } from "@arthur/core/src/host.ts";',
		'export * from "@arthur/core/testing/extra";',
		'import { host } from "../../core/src/host.ts";',
		'const lazy = await import("@arthur/schedule");',
		'import { self } from "@arthur/telegram";',
		'import { own } from "./telegram.ts";',
		"",
	].join("\n");
	assert.deepEqual(check({ "packages/telegram/src/bot.ts": text }), [
		"packages/telegram/src/bot.ts: imports @arthur/youtrack; a plugin imports no other plugin",
		"packages/telegram/src/bot.ts: imports @arthur/youtrack; a plugin imports no other plugin",
		"packages/telegram/src/bot.ts: imports @arthur/core/src/host.ts; a plugin imports only @arthur/core and its published subpaths",
		"packages/telegram/src/bot.ts: imports @arthur/core/testing/extra; a plugin imports only @arthur/core and its published subpaths",
		"packages/telegram/src/bot.ts: imports ../../core/src/host.ts, a path outside its package",
		"packages/telegram/src/bot.ts: imports @arthur/schedule; a plugin imports no other plugin",
	]);
});

test("the core imports no plugin", () => {
	const text = 'import type { Bot } from "@arthur/telegram";\nimport "../../telegram/src/telegram.ts";\n';
	assert.deepEqual(check({ "packages/core/src/run.ts": text }), [
		"packages/core/src/run.ts: imports @arthur/telegram; the core imports no plugin",
		"packages/core/src/run.ts: imports ../../telegram/src/telegram.ts, a path outside its package",
	]);
});

test("a package without a test fails", () => {
	assert.deepEqual(
		check({ "packages/telegram/test/telegram.test.ts": undefined, "packages/telegram/test/helper.ts": "" }),
		["packages/telegram: has no test; a package has at least one test/*.test.ts"],
	);
});
