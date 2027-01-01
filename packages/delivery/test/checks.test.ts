import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, gitRepository, temporaryFolder } from "@arthur/core/testing";
import checks from "../src/checks-extension.ts";
import { delivery } from "../src/delivery.ts";
import { fixNote } from "../src/fix-diff.ts";

const SUMMARY = (passed: number, failed: number) => `✔ a\nℹ tests ${passed + failed}\nℹ suites 0\nℹ pass ${passed}\nℹ fail ${failed}\nℹ duration_ms 5\n`;
const BOTH = JSON.stringify({ scripts: { check: "tsc", test: "node --test" } });
const ALL = JSON.stringify({ scripts: { check: "tsc", test: "node --test", mutate: "node test/mutate.ts" } });
// What test/mutate.ts prints: each survivor, then its summary.
const MUTATED = (survived: number) => `${"survived: src/a.ts:1: a > 1 => a >= 1\n".repeat(survived)}mutate: 4 mutants, ${4 - survived} caught, ${survived} survived\n`;

type Call = { readonly toolName: string; readonly input?: object; readonly output?: string; readonly isError?: boolean; readonly details?: object; readonly during?: () => void };

// The extension loaded as omp loads it into job `2026-01-01-worker-00000001` of a home folder, the worktree a Git repository
// whose one commit holds its package.json `packageJson` (none when null); `run(calls)` plays each call as omp hands it over,
// its `tool_call`, what the command does to the tree (`during`), then its `tool_result`, and answers the job's `checks`, the
// worktree's HEAD in it written `<commit>`; `begin(id, call)` and `end(id, call)` play one half of a call; `stop()` plays the run's
// end, `session_stop`, and answers what each handler said; `job(fields)` writes the job record's files.
function load(t: TestContext, packageJson: string | null = BOTH) {
	const [home, worktree] = [temporaryFolder(), gitRepository(packageJson === null ? {} : { "package.json": packageJson })];
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-C", worktree, ...args], { encoding: "utf8" }).trim();
	const [before, record] = [process.env.ARTHUR_JOB, join(home, "jobs", "2026-01-01-worker-00000001")];
	process.env.ARTHUR_JOB = record;
	t.after(() => (before === undefined ? delete process.env.ARTHUR_JOB : (process.env.ARTHUR_JOB = before)));
	const handlers: { readonly event: string; readonly handler: (event: object, ctx: { readonly cwd: string }) => unknown }[] = [];
	checks({ on: (event, handler) => void handlers.push({ event, handler: handler as (event: object, ctx: { readonly cwd: string }) => unknown }) });
	const file = join(home, "delivery", "2026-01-01-worker-00000001", "checks");
	const emit = (type: string, event: object) => handlers.filter((each) => each.event === type).map(({ handler }) => handler({ type, ...event }, { cwd: worktree }));
	// What `tool_call` answers: the input the call runs with when it revises it, never a block.
	const begin = (toolCallId: string, { toolName, input = {} }: Call) => emit("tool_call", { toolCallId, toolName, input }).map((answer) => (assert.equal((answer as { block?: unknown } | undefined)?.block, undefined, "the call is not blocked"), answer));
	const end = (toolCallId: string, { toolName, input = {}, output = "", isError = false, details = {} }: Call) => {
		for (const answer of emit("tool_result", { toolCallId, toolName, input, content: [{ type: "text", text: output }], details, isError })) assert.equal(answer, undefined, "the result is left as it is");
	};
	const read = () => (existsSync(file) ? readFileSync(file, "utf8").replaceAll(git("rev-parse", "HEAD"), "<commit>") : "");
	let calls = 0;
	const run = (...each: readonly Call[]) => {
		for (const call of each) {
			const id = `toolu_${++calls}`;
			begin(id, call);
			call.during?.();
			end(id, call);
		}
		return read();
	};
	const stop = () => emit("session_stop", {});
	const job = (fields: Readonly<Record<string, string>>) => {
		mkdirSync(record, { recursive: true });
		for (const [name, value] of Object.entries(fields)) writeFileSync(join(record, name), `${value}\n`);
	};
	return { run, begin, end, read, stop, job, file, worktree, git };
}

const bash = (command: string, output = "", isError = false): Call => ({ toolName: "bash", input: { command }, output, isError });

test("a check passes by its exit status, and fails on it or on a TypeScript error a pipe hides", (t) => {
	assert.equal(load(t).run(bash("npm run check", "> tsc\n")), "check pass <commit> clean\n");
	assert.equal(load(t).run(bash("npm run check", "Command exited with code 2", true)), "check fail <commit> clean\n");
	assert.equal(load(t).run(bash("npm run check | tail -5", "src/a.ts(3,1): error TS2304: Cannot find name 'x'.\n")), "check fail <commit> clean\n");
});

test("a test takes its counts from node --test's last summary, a piped one too, or its exit status without one; npm t and npm run test count", (t) => {
	assert.equal(load(t).run(bash("npm test", SUMMARY(5, 0))), "test pass 5/5 <commit> clean\n");
	assert.equal(load(t).run(bash("npm test 2>&1 | tail -20", SUMMARY(4, 1))), "test fail 4/5 <commit> clean\n", "the pipe's status says 0; the summary says fail");
	assert.equal(load(t).run(bash("npm t", `${SUMMARY(1, 1)}${SUMMARY(2, 0)}`)), "test pass 2/2 <commit> clean\n");
	assert.equal(load(t).run(bash("npm run test", "no summary\n", true)), "test fail <commit> clean\n");
	assert.equal(load(t).run(bash("npm run test", "no summary\n")), "test pass <commit> clean\n");
});

test("commands joined by ;, && or | give one line each, in their order; any other command, or one that only mentions npm test, none", (t) => {
	assert.equal(load(t).run(bash("npm run check && npm test", SUMMARY(3, 0))), "check pass <commit> clean\ntest pass 3/3 <commit> clean\n");
	assert.equal(load(t).run(bash("npm test; npm run check", SUMMARY(3, 0))), "test pass 3/3 <commit> clean\ncheck pass <commit> clean\n");
	assert.equal(load(t).run(bash("npm ci | tail -1 && npm test | tail -3", SUMMARY(3, 0))), "test pass 3/3 <commit> clean\n");
	for (const command of ["npm install", "git commit -m 'npm test'", "echo npm test", "npm run checkout", "npm testing", "grep -rn 'npm test' docs"])
		assert.equal(load(t).run(bash(command, SUMMARY(3, 0))), "", command);
	assert.equal(load(t).run({ toolName: "read", input: { path: "package.json" }, output: "npm test" }), "", "another tool");
});

test("a run behind NAME=value assignments, or through bun run, counts; bun test and one that only names it in text, none", (t) => {
	assert.equal(load(t).run(bash("TMPDIR=$PWD/node_modules/.tmp npm run check 2>&1; echo check=$?", "check=0\n")), "check pass <commit> clean\n");
	assert.equal(load(t).run(bash(`A=1 B='x y' C="z; w" npm test`, SUMMARY(3, 0))), "test pass 3/3 <commit> clean\n");
	const all = bash("bun run check && CI=1 bun run test && bun run mutate", `${SUMMARY(2, 0)}${MUTATED(0)}`);
	assert.equal(load(t, ALL).run(all), "check pass <commit> clean\ntest pass 2/2 <commit> clean\nmutate pass 4 run, 0 survived, 0 not run <commit> clean\n");
	assert.deepEqual(load(t).begin("toolu_1", bash("CI=1 bun run check")), [{ input: { command: "CI=1 bun run check", timeout: 1800 } }]);
	const texts = ["bun test", "bun run checkout", "echo bun run check", "echo TMPDIR=x npm run check", "git commit -m 'CI=1 npm test'", `A="x; npm run check"`, "A=1 echo npm test", "A=1"];
	for (const command of texts) assert.equal(load(t).run(bash(command, SUMMARY(3, 0))), "", command);
});

test("a script the package.json does not declare, or a missing or broken package.json, gives no line", (t) => {
	assert.equal(load(t, JSON.stringify({ scripts: { test: "node --test" } })).run(bash("npm run check && npm test", SUMMARY(3, 0))), "test pass 3/3 <commit> clean\n");
	for (const text of [null, "{ broken", "null", JSON.stringify({ scripts: { check: 1, test: ["x"] } })]) assert.equal(load(t, text).run(bash("npm run check && npm test", SUMMARY(3, 0))), "", String(text));
	const { run, worktree } = load(t);
	assert.equal(run(bash("npm test", SUMMARY(1, 0))), "test pass 1/1 <commit> clean\n");
	rmSync(join(worktree, "package.json"));
	assert.equal(run(bash("npm test", SUMMARY(1, 0))), "test pass 1/1 <commit> clean\n", "read at each call: the worktree's package.json, gone during the job, declares none");
});

test("each line ends with the worktree's HEAD and dirty when a tracked file differs from it, else clean; an edit adds no line; outside Git, none", (t) => {
	const { run, worktree, git } = load(t);
	const first = git("rev-parse", "HEAD");
	writeFileSync(join(worktree, "notes.txt"), "untracked\n");
	assert.equal(run(bash("npm test", SUMMARY(3, 0))), "test pass 3/3 <commit> clean\n", "an untracked file is on no branch");
	writeFileSync(join(worktree, "package.json"), `${BOTH}\n`);
	assert.equal(run({ toolName: "edit", input: { path: "package.json" } }, bash("npm run check")), "test pass 3/3 <commit> clean\ncheck pass <commit> dirty\n");
	git("commit", "--quiet", "--all", "-m", "second");
	assert.equal(run(bash("npm run check")), `test pass 3/3 ${first} clean\ncheck pass ${first} dirty\ncheck pass <commit> clean\n`, "a commit leaves the earlier lines on theirs");
	const outside = load(t);
	rmSync(join(outside.worktree, ".git"), { recursive: true });
	assert.equal(outside.run(bash("npm test", SUMMARY(3, 0))), "", "no commit to name");
});

test("a line is clean only when the call began and ended on the same clean tree, and names the commit it began on", (t) => {
	const { run, worktree, git } = load(t);
	const last = (text: string) => text.trimEnd().split("\n").at(-1);
	const first = git("rev-parse", "HEAD");
	writeFileSync(join(worktree, "package.json"), `${BOTH}\n`);
	assert.equal(last(run({ ...bash("npm test; git stash", SUMMARY(3, 0)), during: () => git("stash", "--quiet") })), "test pass 3/3 <commit> dirty", "tested beside a change, stashed after");
	writeFileSync(join(worktree, "package.json"), `${BOTH}\n`);
	git("commit", "--quiet", "--all", "-m", "second");
	const back = { ...bash(`git checkout ${first} -- . && npm test && git checkout HEAD -- .`, SUMMARY(3, 0)), during: () => void [git("checkout", first, "--", "."), git("checkout", "HEAD", "--", ".")] };
	assert.equal(last(run(back)), "test pass 3/3 <commit> dirty", "an older tree checked out, tested and put back");
	const detached = { ...bash(`git checkout -q ${first} && npm test && git checkout -q -`, SUMMARY(3, 0)), during: () => void [git("checkout", "--quiet", first), git("checkout", "--quiet", "-")] };
	assert.equal(last(run(detached)), "test pass 3/3 <commit> dirty", "an older commit checked out, tested and put back");
	assert.equal(last(run(bash("npm test", SUMMARY(3, 0)))), "test pass 3/3 <commit> clean", "the same clean tree again");
	assert.equal(last(run({ ...bash("npm test && truncate -s -1 package.json", SUMMARY(3, 0)), during: () => writeFileSync(join(worktree, "package.json"), BOTH) })), "test pass 3/3 <commit> dirty", "changed after");
	assert.equal(last(run({ ...bash("npm test; echo >> package.json", SUMMARY(3, 0)), during: () => writeFileSync(join(worktree, "package.json"), `${BOTH}\n`) })), "test pass 3/3 <commit> dirty", "tested beside a change, undone after");
	const rewrite = () => void [writeFileSync(join(worktree, "package.json"), "{}"), writeFileSync(join(worktree, "package.json"), `${BOTH}\n`)];
	assert.equal(last(run({ ...bash("cp old.json package.json && npm test && git show HEAD:package.json > package.json", SUMMARY(3, 0)), during: rewrite })), "test pass 3/3 <commit> dirty", "an older file put in, tested and put back without Git");
	// Another file of the same size tested and put back, its mtime too (`touch -r`): only its ctime tells.
	const reference = join(temporaryFolder(), "reference");
	const restamp = () => {
		execFileSync("touch", ["-r", join(worktree, "package.json"), reference]);
		writeFileSync(join(worktree, "package.json"), `${BOTH}\n`.replace("tsc", "tsx"));
		writeFileSync(join(worktree, "package.json"), `${BOTH}\n`);
		execFileSync("touch", ["-r", reference, join(worktree, "package.json")]);
	};
	assert.equal(last(run({ ...bash("touch -r package.json ref && cp old.json package.json && npm test && git show HEAD:package.json > package.json && touch -r ref package.json", SUMMARY(3, 0)), during: restamp })), "test pass 3/3 <commit> dirty", "put back with its mtime");
	const second = git("rev-parse", "HEAD");
	assert.equal(last(run({ ...bash("npm test; git commit -q --allow-empty -m empty", SUMMARY(3, 0)), during: () => git("commit", "--quiet", "--allow-empty", "-m", "empty") })), `test pass 3/3 ${second} dirty`, "the same tree, another commit");
	const empty = git("rev-parse", "HEAD");
	writeFileSync(join(worktree, "package.json"), BOTH);
	assert.equal(last(run({ ...bash("npm test && git commit -qam third", SUMMARY(3, 0)), during: () => git("commit", "--quiet", "--all", "-m", "third") })), `test pass 3/3 ${empty} dirty`, "tested beside a change, then committed");
});

test("a file Git is told not to look at (assume-unchanged, skip-worktree) is a change", (t) => {
	for (const flag of ["--assume-unchanged", "--skip-worktree"]) {
		const { run, worktree, git } = load(t);
		git("update-index", flag, "package.json");
		writeFileSync(join(worktree, "package.json"), `${BOTH}\n`);
		assert.equal(git("status", "--porcelain", "--untracked-files=no"), "", "hidden from git status");
		assert.equal(run(bash("npm test", SUMMARY(3, 0))), "test pass 3/3 <commit> dirty\n", flag);
	}
});

test("the reads run no fsmonitor the worktree's config names, nor read a replacement (refs/replace)", (t) => {
	const { run, worktree, git } = load(t);
	const [ran, monitor] = [join(temporaryFolder(), "ran"), join(temporaryFolder(), "fsmonitor")];
	writeFileSync(monitor, `#!/bin/sh\necho fsmonitor >> '${ran}'\n`, { mode: 0o755 });
	git("config", "core.fsmonitor", monitor);
	assert.equal(run(bash("npm test", SUMMARY(3, 0))), "test pass 3/3 <commit> clean\n");
	assert.equal(existsSync(ran), false, "the fsmonitor did not run");
	git("config", "--unset", "core.fsmonitor");
	// HEAD replaced by a commit of the staged change: git status, reading the replacement, sees none.
	writeFileSync(join(worktree, "package.json"), `${BOTH}\n`);
	git("add", "package.json");
	git("replace", git("rev-parse", "HEAD"), git("commit-tree", git("write-tree"), "-m", "replacement"));
	assert.equal(git("status", "--porcelain", "--untracked-files=no"), "", "hidden by the replacement");
	assert.equal(run(bash("npm test", SUMMARY(3, 0))), "test pass 3/3 <commit> clean\ntest pass 3/3 <commit> dirty\n");
});

test("the reads take no optional lock: an index whose stat data went stale is not rewritten", (t) => {
	const { run, worktree } = load(t);
	const index = join(worktree, ".git", "index");
	utimesSync(join(worktree, "package.json"), new Date(1_000_000), new Date(1_000_000));
	const before = statSync(index, { bigint: true });
	assert.equal(run(bash("npm test", SUMMARY(3, 0))), "test pass 3/3 <commit> clean\n");
	const after = statSync(index, { bigint: true });
	assert.deepEqual([after.ino, after.mtimeNs], [before.ino, before.mtimeNs], "git status refreshes the index only when it may lock it");
});

test("calls that overlap are each recorded on the tree they began on, in either order of their ends; a result whose call was not seen is dirty", (t) => {
	const { begin, end, read, worktree, git } = load(t);
	const [tests, check] = [bash("npm test", SUMMARY(3, 0)), bash("npm run check")];
	writeFileSync(join(worktree, "package.json"), `${BOTH}\n`);
	begin("toolu_a", tests);
	git("checkout", "--", "package.json");
	begin("toolu_b", check);
	end("toolu_a", tests);
	end("toolu_b", check);
	assert.equal(read(), "test pass 3/3 <commit> dirty\ncheck pass <commit> clean\n", "ended in the order they began");
	writeFileSync(join(worktree, "package.json"), `${BOTH}\n`);
	begin("toolu_c", tests);
	git("checkout", "--", "package.json");
	begin("toolu_d", check);
	end("toolu_d", check);
	end("toolu_c", tests);
	assert.equal(read(), "test pass 3/3 <commit> dirty\ncheck pass <commit> clean\ncheck pass <commit> clean\ntest pass 3/3 <commit> dirty\n", "the later one ended first");
	end("toolu_e", tests);
	assert.equal(read(), "test pass 3/3 <commit> dirty\ncheck pass <commit> clean\ncheck pass <commit> clean\ntest pass 3/3 <commit> dirty\ntest pass 3/3 <commit> dirty\n");
});

test("a tracked file whose folder is now a file neither blocks the call nor throws at its end", (t) => {
	const { run, worktree, git } = load(t);
	mkdirSync(join(worktree, "src"));
	writeFileSync(join(worktree, "src", "a.ts"), "export {};\n");
	git("add", "--all");
	git("commit", "--quiet", "-m", "second");
	const flatten = () => void [rmSync(join(worktree, "src"), { recursive: true }), writeFileSync(join(worktree, "src"), "")];
	assert.equal(run({ ...bash("rm -r src && touch src && npm test", SUMMARY(3, 0)), during: flatten }), "test pass 3/3 <commit> dirty\n", "ENOTDIR as the call ends");
	assert.equal(run(bash("npm test", SUMMARY(3, 0))), "test pass 3/3 <commit> dirty\ntest pass 3/3 <commit> dirty\n", "ENOTDIR as the call begins");
});

test("a check call runs with a timeout of at least 1800 seconds or none; any other command, and a script the package.json lacks, run as given", (t) => {
	const { begin } = load(t, JSON.stringify({ scripts: { test: "node --test" } }));
	const call = (input: object, toolName = "bash") => begin("toolu_1", { toolName, input });
	assert.deepEqual(call({ command: "npm test" }), [{ input: { command: "npm test", timeout: 1800 } }], "no timeout: 300 s in omp");
	assert.deepEqual(call({ command: "npm test 2>&1 | tail -5", timeout: 300 }), [{ input: { command: "npm test 2>&1 | tail -5", timeout: 1800 } }]);
	assert.deepEqual(call({ command: "npm ci && npm t", timeout: 1799 }), [{ input: { command: "npm ci && npm t", timeout: 1800 } }]);
	assert.deepEqual(call({ command: "npm test", timeout: 1800 }), [{ input: { command: "npm test", timeout: 1800 } }]);
	assert.deepEqual(call({ command: "npm test", timeout: 2400, cwd: "sub" }), [{ input: { command: "npm test", timeout: 2400, cwd: "sub" } }], "a longer one kept, the rest of the input too");
	assert.deepEqual(call({ command: "npm test", timeout: 0 }), [{ input: { command: "npm test", timeout: 0 } }], "0 is no deadline in omp, kept");
	assert.deepEqual(call({ command: "npm test", timeout: -1 }), [{ input: { command: "npm test", timeout: 1800 } }], "only 0 is no deadline");
	assert.deepEqual(call({ command: "npm test", timeout: "0" }), [{ input: { command: "npm test", timeout: 1800 } }], "a 0 that is no number is none");
	assert.deepEqual(call({ command: "npm test", timeout: "2400" }), [{ input: { command: "npm test", timeout: 1800 } }], "a timeout that is no number is none");
	for (const input of [{ command: "ls", timeout: 10 }, { command: "echo npm test" }, { command: "npm run check" }, {}]) assert.deepEqual(call(input), [undefined], JSON.stringify(input));
	assert.deepEqual(call({ command: "npm test" }, "read"), [undefined], "another tool");
});

test("a mutate run passes only on a 0 exit status and a last summary with 0 survived, its counts from that summary, gets the 1800 s too, and needs the script", (t) => {
	assert.equal(load(t, ALL).run(bash("npm run mutate", MUTATED(0))), "mutate pass 4 run, 0 survived, 0 not run <commit> clean\n");
	assert.equal(load(t, ALL).run(bash("npm run mutate -- --max 5", MUTATED(1), true)), "mutate fail 4 run, 1 survived, 0 not run <commit> clean\n");
	assert.equal(load(t, ALL).run(bash("npm run mutate 2>&1 | tail -3", MUTATED(2))), "mutate fail 4 run, 2 survived, 0 not run <commit> clean\n", "the pipe's status says 0; the summary says survivors");
	assert.equal(load(t, ALL).run(bash("npm run mutate | tail -1", "mutate: refused: the tree has uncommitted changes to tracked files; commit them first\n")), "mutate fail <commit> clean\n", "no summary, no counts");
	assert.equal(load(t, ALL).run(bash("npm run mutate", `${MUTATED(0)}npm error code 1\n`, true)), "mutate fail 4 run, 0 survived, 0 not run <commit> clean\n", "0 survived, but its exit status failed");
	assert.equal(load(t, ALL).run(bash("npm run mutate; npm run mutate", `${MUTATED(3)}${MUTATED(0)}`)), "mutate pass 4 run, 0 survived, 0 not run <commit> clean\nmutate pass 4 run, 0 survived, 0 not run <commit> clean\n", "the last summary");
	assert.equal(load(t, ALL).run(bash("npm run check && npm test && npm run mutate", `${SUMMARY(3, 0)}${MUTATED(0)}`)), "check pass <commit> clean\ntest pass 3/3 <commit> clean\nmutate pass 4 run, 0 survived, 0 not run <commit> clean\n");
	// AR0637: a capped run's summary says how many it left; the review gate reads them.
	const capped = "survived: src/a.ts:1: a > 1 => a >= 1\nmutate: 4 mutants, 3 caught, 1 survived; 12 not run (--max 4)\n";
	assert.equal(load(t, ALL).run(bash("npm run mutate -- --max 4", capped, true)), "mutate fail 4 run, 1 survived, 12 not run <commit> clean\n");
	assert.equal(load(t, ALL).run(bash("npm run mutate -- --max 2", `${MUTATED(0)}mutate: 2 mutants, 2 caught, 0 survived; 10 not run (--max 2)\n`)), "mutate pass 2 run, 0 survived, 10 not run <commit> clean\n", "the last summary's counts");
	assert.deepEqual(load(t, ALL).begin("toolu_1", bash("npm run mutate")), [{ input: { command: "npm run mutate", timeout: 1800 } }]);
	const unbounded = { toolName: "bash", input: { command: "npm run mutate -- --max 25", timeout: 0 } };
	assert.deepEqual(load(t, ALL).begin("toolu_1", unbounded), [{ input: unbounded.input }], "no deadline stays none (AR0662)");
	const without = load(t);
	assert.deepEqual(without.begin("toolu_1", bash("npm run mutate")), [undefined], "a package.json without the script: run as given");
	assert.equal(without.run(bash("npm run mutate", MUTATED(0))), "", "and no line");
});

test("a mutate line is clean when the call began and ended on the same clean commit, files written and put back between; a test beside it is not", (t) => {
	const { run, worktree, git } = load(t, ALL);
	const last = (text: string) => text.trimEnd().split("\n").at(-1);
	const file = join(worktree, "package.json");
	const putBack = () => writeFileSync(file, readFileSync(file));
	assert.equal(run({ ...bash("npm run mutate && npm test", `${MUTATED(0)}${SUMMARY(3, 0)}`), during: putBack }), "mutate pass 4 run, 0 survived, 0 not run <commit> clean\ntest pass 3/3 <commit> dirty\n");
	appendFileSync(file, "\n");
	assert.equal(last(run({ ...bash("npm run mutate; git checkout -- .", MUTATED(0)), during: () => git("checkout", "--", ".") })), "mutate pass 4 run, 0 survived, 0 not run <commit> dirty", "began beside a change");
	assert.equal(last(run({ ...bash("npm run mutate; echo >> package.json", MUTATED(0)), during: () => appendFileSync(file, "\n") })), "mutate pass 4 run, 0 survived, 0 not run <commit> dirty", "ended beside a change");
	git("checkout", "--", ".");
	const first = git("rev-parse", "HEAD");
	assert.equal(last(run({ ...bash("npm run mutate; git commit -q --allow-empty -m e", MUTATED(0)), during: () => git("commit", "--quiet", "--allow-empty", "-m", "e") })), `mutate pass 4 run, 0 survived, 0 not run ${first} dirty`, "another commit");
	assert.equal(last(run({ ...bash("npm run mutate", MUTATED(0)), during: putBack })), "mutate pass 4 run, 0 survived, 0 not run <commit> clean", "the same clean commit again");
});

test("a call the bash tool moved to the background, and a job without a record, give no line", (t) => {
	const { run } = load(t);
	assert.equal(run({ ...bash("npm test", "Backgrounded as job 1; result will be delivered automatically."), details: { async: { state: "running", jobId: "1", type: "bash" } } }), "");
	const before = process.env.ARTHUR_JOB;
	delete process.env.ARTHUR_JOB;
	t.after(() => (process.env.ARTHUR_JOB = before));
	const handlers: unknown[] = [];
	checks({ on: (_event, handler) => void handlers.push(handler) });
	assert.deepEqual(handlers, [], "the coordinator, or omp run by hand, records nothing");
});

const BRANCH = "arthur/2026-01-01-worker-00000001";
const ASK = "Commit your work, then run npm run check && npm test in one bash call and npm run mutate in another, on the committed tip; change nothing after them, name each mutant that survives, and end with your final message again, whole. A run that stopped with a Blocked: line ends again with it.";
const PASSING = bash("npm run check && npm test && npm run mutate", `${SUMMARY(3, 0)}${MUTATED(0)}`);
// What each `session_stop` answer names as missing, from the reminder's `<why>: <what is missing>. [Your checks ran ...] Commit your work`; none, undefined.
const missing = (answers: readonly unknown[]) => answers.map((answer) => /: ([^:]*?)\. (?:Your checks ran|Commit your work)/.exec((answer as { additionalContext?: string } | undefined)?.additionalContext ?? "")?.[1]);

test("a worker's run that ends before check, test and mutate passed on its clean committed tip goes on once, told what is missing", (t) => {
	const { stop, job, git } = load(t, ALL);
	job({ kind: "worker", branch: BRANCH });
	const tip = git("rev-parse", "HEAD").slice(0, 7);
	const why = `${BRANCH} at ${tip} is reviewed only once the job's checks passed on its clean tip (check and test pass, mutate ran at least min(100, all) mutants)`;
	assert.deepEqual(stop(), [{ continue: true, additionalContext: `[Arthur] Before your run ends: Arthur starts no review yet: ${why}: no check, no test, no mutate. ${ASK}` }]);
	assert.deepEqual(stop(), [undefined], "the run's second end is its end, its checks missing or not");
	const worker = (packageJson = ALL) => {
		const loaded = load(t, packageJson);
		loaded.job({ kind: "worker", branch: BRANCH });
		return loaded;
	};
	const some = worker();
	some.run(bash("npm run check && npm test", SUMMARY(3, 0)));
	assert.deepEqual(missing(some.stop()), ["no mutate"]);
	const failing = worker();
	failing.run(bash("npm run check && npm test && npm run mutate", `${SUMMARY(2, 1)}${MUTATED(0)}`));
	assert.deepEqual(missing(failing.stop()), ["test fail 2/3"]);
	const dirty = worker();
	appendFileSync(join(dirty.worktree, "package.json"), "\n");
	dirty.run(PASSING);
	assert.deepEqual(missing(dirty.stop()), ["check ran on a dirty tree, test ran on a dirty tree, mutate ran on a dirty tree"]);
	const later = worker();
	later.run(PASSING);
	const checked = later.git("rev-parse", "HEAD").slice(0, 7);
	later.git("commit", "--quiet", "--allow-empty", "-m", "docs");
	const now = later.git("rev-parse", "HEAD").slice(0, 7);
	const gaps = `check ran on ${checked}, not the tip, test ran on ${checked}, not the tip, mutate ran on ${checked}, not the tip`;
	const moved = `Your checks ran on ${checked}, and your tip is now ${now}: any commit after them needs them run again.`;
	assert.deepEqual(later.stop(), [{ continue: true, additionalContext: `[Arthur] Before your run ends: Arthur starts no review yet: ${BRANCH} at ${now}${why.slice(why.indexOf(" is reviewed"))}: ${gaps}. ${moved} ${ASK}` }], "a commit after the checks (AR0687)");
});

// The hand-back's instruction after a `Recheck: fix` (AR0910), whose first line names the commit reviewed.
test("a worker that fixes a Recheck: fix is not told of mutate while its fix is docs, added test lines and // lines; one that changes code is", (t) => {
	// The end of a run that committed `path`, then made `calls`; `gap` stands between the instruction's start and its note.
	const end = (path: string, calls: readonly Call[], gap = " ") => {
		const { run, stop, job, worktree, git } = load(t, ALL);
		job({ kind: "worker", branch: BRANCH, continue: `Review r says FAIL.${gap}${fixNote(git("rev-parse", "HEAD"))}\n\n## The review's final message\n\nA test is missing.` });
		mkdirSync(join(worktree, "test"));
		writeFileSync(join(worktree, path), "a();\n");
		git("add", "--all");
		git("commit", "--quiet", "-m", "fix");
		run(...calls);
		return stop();
	};
	const both = bash("npm run check && npm test", SUMMARY(3, 0));
	assert.deepEqual(end("test/a.test.ts", [both]), [undefined]);
	assert.deepEqual(missing(end("a.ts", [both])), ["no mutate"]);
	assert.deepEqual(missing(end("test/a.test.ts", [both], "\n\n")), ["no mutate"], "a commit named below the first line, in the findings, is not the instruction's");
	const [answer] = end("test/a.test.ts", []) as [{ readonly additionalContext: string }];
	assert.deepEqual(missing([answer]), ["no check, no test"]);
	assert.ok(answer.additionalContext.endsWith(` ${ASK.replace(" and npm run mutate in another", "")}`), answer.additionalContext);
});

test("a run whose tip has its checks passed clean, a job of another kind or on another machine, and a worktree outside Git, are not told", (t) => {
	const ended = (fields: Readonly<Record<string, string>>, packageJson = ALL, calls: readonly Call[] = []) => {
		const { run, stop, job } = load(t, packageJson);
		job(fields);
		run(...calls);
		return stop();
	};
	assert.deepEqual(ended({ kind: "worker", branch: BRANCH }, ALL, [PASSING]), [undefined]);
	assert.deepEqual(ended({ kind: "worker", branch: BRANCH }, BOTH, [bash("npm run check && npm test", SUMMARY(3, 0))]), [undefined], "no mutate script, none due");
	assert.deepEqual(ended({ kind: "review" }), [undefined]);
	assert.deepEqual(ended({ branch: BRANCH }), [undefined], "a record without its kind");
	assert.deepEqual(ended({ kind: "worker", branch: BRANCH, machine: "box" }), [undefined], "its checks are on its machine; arthur review asks none");
	const outside = load(t, ALL);
	outside.job({ kind: "worker", branch: BRANCH });
	rmSync(join(outside.worktree, ".git"), { recursive: true });
	assert.deepEqual(outside.stop(), [undefined]);
});

// Which reminders a run's end got, in the order its one answer holds them; without an answer, none.
const told = ([answer]: readonly unknown[]) => Array.from(((answer as { additionalContext?: string } | undefined)?.additionalContext ?? "").matchAll(/^\[Arthur\] Before your run ends: (Arthur starts no review yet|these processes of your job are still running)/gm), (match) => (match[1]?.startsWith("these") ? "processes" : "checks"));

test("the run's end gets one answer, the checks' reminder then the processes', each at most once per run: a later end gets only the one not given yet", async (t) => {
	const worker = () => {
		const loaded = load(t, ALL);
		loaded.job({ kind: "worker", branch: BRANCH });
		return loaded;
	};
	const first = worker();
	assert.deepEqual(told(first.stop()), ["checks"], "no process left yet");
	// A process the job left: a child of this process, which the extension takes for the agent, gone and reaped at the test's end.
	const left = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
	t.after(() => (left.kill("SIGKILL"), once(left, "exit")));
	const [second] = first.stop() as [{ readonly continue: boolean; readonly additionalContext: string }];
	assert.deepEqual([told([second]), second.continue, second.additionalContext.includes(`\n\n- pid ${left.pid}: ${process.execPath} -e `)], [["processes"], true, true], "its checks still missing are not told again");
	assert.deepEqual(first.stop(), [undefined], "both given: the run's third end is its end, its checks missing and a process left");
	const both = worker();
	const [joined] = both.stop() as [{ readonly additionalContext: string }];
	assert.deepEqual(told([joined]), ["checks", "processes"]);
	assert.ok(joined.additionalContext.includes(` ${ASK}\n\n[Arthur] Before your run ends: these processes of your job are still running.\n\n- pid ${left.pid}: `), joined.additionalContext);
	assert.deepEqual(both.stop(), [undefined]);
	const passed = worker();
	passed.run(PASSING);
	assert.deepEqual(told(passed.stop()), ["processes"], "its checks passed on its clean tip");
	passed.git("commit", "--quiet", "--allow-empty", "-m", "docs");
	assert.deepEqual(told(passed.stop()), ["checks"], "the process still left is not named again");
	assert.deepEqual(passed.stop(), [undefined]);
});

test("delivery registers this extension alone, the one that answers a run's end: a job's record names it and no other", async () => {
	const root = gitRepository({}, join(temporaryFolder(), "acme"));
	const fake = fakeHost({ name: "delivery", root });
	fake.provide("projects", () => [{ name: "acme", path: root, prefix: "AC" }]);
	await fake.setup(delivery());
	const job = await fake.host.jobs.spawn({ task: "Go." });
	// A path from the core's `src/`, as the wrapper resolves it (packages/core/src/wrapper.ts).
	assert.equal(readFileSync(join(dirname(fake.host.folder), "jobs", job.id, "extensions"), "utf8"), join("..", "..", "delivery", "src", "checks-extension.ts"));
});
