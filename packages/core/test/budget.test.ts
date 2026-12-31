import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import budget from "../src/budget.ts";
import { fakeAgent, gitRepository, temporaryFolder, until } from "../src/testing.ts";
import { commit, endedThere, git, read, setup } from "./fake-machine.ts";

// The budget extension (budget.ts): docs/commands/spawn.md, "Limits".

const START = (total: string, spent: string, left: string) => `[Arthur] The budget of this job, all its runs together, is ${total}: ${spent} is spent, ${left} is left. 9 in 10 such tickets finish within it. Use what the work needs; commit as you go.`;
const COMMIT = (spent: string, total: string) => `[Arthur] ${spent} of this job's budget of ${total} is spent. Commit now, then go on.`;
const REFUSED = (spent: string, total: string) => `arthur: refused: ${spent} of this job's budget of ${total} is spent, and tracked files have changes that are not committed; at the budget the run stops. Commit them now (git add, git commit), then make this call again: it is refused only this once`;

type Handlers = Record<string, (event: object, ctx: object) => { block?: true; reason?: string; message?: { content: string } } | undefined>;
// The extension loaded for a job with the record `files`, in the worktree `cwd`: `sent`, the messages it sends; `start` answers the one a
// turn starts with, `spend` writes the cost, `call` asks it about a tool call, `result` is the end of one. `job` is ARTHUR_JOB, the record's folder unless given (null: unset).
function load(files: Readonly<Record<string, string>>, cwd = temporaryFolder(), job?: string | null) {
	const record = temporaryFolder();
	for (const [name, text] of Object.entries(files)) writeFileSync(join(record, name), text);
	const [before, folder] = [process.env.ARTHUR_JOB, process.cwd()];
	if (job === null) delete process.env.ARTHUR_JOB;
	else process.env.ARTHUR_JOB = job ?? record;
	const [sent, handlers] = [[] as unknown[], {} as Handlers];
	// From the record's folder, so that a record named "" would find its files.
	process.chdir(record);
	try {
		budget({ on: (event: string, handler: unknown) => void (handlers[event] = handler as Handlers[string]), sendUserMessage: (...args) => void sent.push(args) });
	} finally {
		process.chdir(folder);
		if (before === undefined) delete process.env.ARTHUR_JOB;
		else process.env.ARTHUR_JOB = before;
	}
	return {
		sent,
		handlers,
		record,
		spend: (cost: string) => writeFileSync(join(record, "cost"), cost),
		start: () => handlers.before_agent_start?.({}, {})?.message,
		result: () => handlers.tool_result?.({}, {}),
		call: (toolName: string, input: object) => handlers.tool_call?.({ toolName, input }, { cwd })?.reason,
	};
}

const worker = { kind: "worker", budget: "2", cost: "0.0000" };
// A repository of one tracked file, `change` made in it: by default an edit of that file that is not committed.
function changed(change = (root: string): void => writeFileSync(join(root, "a.txt"), "two\n")): string {
	const root = gitRepository({ "a.txt": "one\n" }, join(temporaryFolder(), "acme"));
	change(root);
	return root;
}

test("a run's first turn starts with the total, what is spent and what is left, a steer's turn after it with nothing", () => {
	const job = load({ ...worker, cost: "0.2500" });
	assert.deepEqual(job.start(), { customType: "arthur-budget", content: START("$2.00", "$0.25", "$1.75"), display: false, attribution: "agent" });
	assert.equal(job.start(), undefined);
	assert.deepEqual(job.sent, []);
});

test("a record without a cost, as one an older Arthur wrote, has nothing spent", () => {
	assert.equal(load({ kind: "worker", budget: "0.5" }).start()?.content, START("$0.50", "$0.00", "$0.50"));
});

test("one message once 75% is spent, none before, never a second", () => {
	const job = load(worker);
	for (const cost of ["0.0000", "1.4999", "1.5000", "1.9000"]) {
		job.spend(cost);
		job.result();
		assert.deepEqual(job.sent, Number(cost) < 1.5 ? [] : [[COMMIT("$1.50", "$2.00"), { deliverAs: "aside", attribution: "agent" }]], cost);
	}
});

test("a run that starts at 75% or more has the start message alone", () => {
	const job = load({ ...worker, cost: "1.5000" });
	assert.equal(job.start()?.content, START("$2.00", "$1.50", "$0.50"));
	job.spend("1.7000");
	job.result();
	assert.deepEqual(job.sent, []);
});

test("nothing for a job with no limit, a kind other than worker, a record without its files, or no job", () => {
	const none: readonly Readonly<Record<string, string>>[] = [{ ...worker, budget: "0" }, { ...worker, kind: "review" }, { kind: "worker", cost: "1.9000" }, { budget: "2", cost: "1.9000" }];
	for (const files of none) assert.deepEqual(load(files).handlers, {}, JSON.stringify(files));
	for (const job of [null, ""]) assert.deepEqual(load(worker, undefined, job).handlers, {}, `ARTHUR_JOB ${job}`);
	assert.deepEqual(Object.keys(load(worker).handlers), ["before_agent_start", "tool_result", "tool_call"]);
});

test("a record deleted while the job runs refuses and says nothing", () => {
	const job = load({ ...worker, cost: "1.0000" }, changed());
	rmSync(job.record, { recursive: true });
	job.result();
	assert.deepEqual([job.call("read", { path: "a.txt" }), job.sent], [undefined, []]);
});

test("from 90% on, one call is refused while a tracked file is uncommitted, not below it and never a second one", () => {
	const job = load({ ...worker, cost: "1.7999" }, changed());
	const call = () => job.call("bash", { command: "npm test" });
	assert.equal(call(), undefined);
	job.spend("1.8000");
	assert.equal(call(), REFUSED("$1.80", "$2.00"));
	job.spend("1.9000");
	assert.deepEqual([call(), job.call("edit", { input: "" })], [undefined, undefined]);
});

test("at 90% a change of any tracked file counts, staged or not; none, an untracked file, or no repository refuses nothing", () => {
	const rows: readonly (readonly [string, string, boolean])[] = [
		["an edit", changed(), true],
		["a removed file", changed((root) => rmSync(join(root, "a.txt"))), true],
		["a new file, staged", changed((root) => (writeFileSync(join(root, "b.txt"), "b\n"), void git(root, "add", "b.txt"))), true],
		["no change", changed(() => {}), false],
		["a new file, untracked", changed((root) => writeFileSync(join(root, "b.txt"), "b\n")), false],
		["no repository", temporaryFolder(), false],
	];
	for (const [what, root, refused] of rows) assert.equal(load({ ...worker, cost: "1.9000" }, root).call("read", { path: "a.txt" }), refused ? REFUSED("$1.90", "$2.00") : undefined, what);
});

test("at 90% a git command passes and leaves the one refusal for the next other call", () => {
	const root = changed();
	const near = () => load({ ...worker, cost: "1.9000" }, root);
	for (const command of ["git status", "git add -A && git commit -m 'npm test'", "cd packages/core && git commit -am x", "GIT_EDITOR=true git commit --amend", "git commit -m \"$(cat <<'EOF'\nfix: a\nEOF\n)\"", "'git' diff"]) {
		const job = near();
		assert.deepEqual([job.call("bash", { command }), job.call("bash", { command: "npm test" })], [undefined, REFUSED("$1.90", "$2.00")], command);
	}
	for (const command of ["npm test", "npm test && git commit -am x", "git add -A; npm test", "cd packages", "cat a.txt", "echo git", "", "X=1"]) assert.equal(near().call("bash", { command }), REFUSED("$1.90", "$2.00"), command);
	assert.equal(near().call("write", { path: "x", command: "git status" }), REFUSED("$1.90", "$2.00"), "another tool");
});

test("the look for changes runs no fsmonitor the repository's config names", () => {
	const [root, folder] = [changed(), temporaryFolder()];
	writeFileSync(join(folder, "monitor"), `#!/bin/sh\ntouch '${join(folder, "ran")}'\n`, { mode: 0o755 });
	git(root, "config", "core.fsmonitor", join(folder, "monitor"));
	assert.equal(load({ ...worker, cost: "1.9000" }, root).call("read", {}), REFUSED("$1.90", "$2.00"));
	assert.equal(existsSync(join(folder, "ran")), false);
});

test("the look for changes writes no index, so no git the agent runs beside it finds it locked", () => {
	const root = changed(() => {});
	const index = () => readFileSync(join(root, ".git", "index"));
	utimesSync(join(root, "a.txt"), 1, 1);
	const before = index();
	assert.equal(load({ ...worker, cost: "1.9000" }, root).call("read", {}), undefined);
	assert.deepEqual(index(), before);
	git(root, "status", "--porcelain");
	assert.notDeepEqual(index(), before, "a plain git status writes it");
});

const lines = (agent: string, name: string) => (existsSync(join(agent, "..", name)) ? readFileSync(join(agent, "..", name), "utf8").trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>) : []);
// What the agent was told: at each start, and between two steps, with the step.
const begun = (agent: string) => lines(agent, "system.jsonl").map(({ messages, step }) => [(messages as { content: string }[])[0]?.content, step]);
const told = (agent: string) => lines(agent, "messages.jsonl").map(({ content, step }) => [content, step]);
const errors = (agent: string) =>
	lines(agent, "session.jsonl").flatMap(({ message }) => {
		const { isError, content } = (message ?? {}) as { readonly isError?: boolean; readonly content?: readonly { readonly text: string }[] };
		return isError ? [content?.[0]?.text] : [];
	});

for (const machine of ["local", "gpu"])
	test(`a worker on ${machine} gets the messages on its first run and on a continued one, and the one refusal`, async () => {
		const gates = temporaryFolder();
		const tool = { tool: "bash", args: { command: "npm test" } };
		const agent = fakeAgent({ steps: [{ message: "Spent.", cost: 1.5, stopReason: "toolUse" }, { waitFor: join(gates, "one") }, tool, { message: "More.", cost: 0.4, stopReason: "toolUse" }, { waitFor: join(gates, "two") }, tool, tool, { message: "Done." }] });
		const { root, home, there, jobs } = setup({ agent });
		writeFileSync(join(root, "a.txt"), "one\n");
		git(root, "add", "a.txt");
		commit(root, "a file");
		const job = await jobs.spawn({ task: "Go.", machine });
		const its = machine === "local" ? home : there;
		// Each step after a cost waits until the wrapper wrote it, as a tool that takes a while does.
		const open = async (gate: string, cost: string) => {
			await until(`the cost ${cost}`, () => read(its, job.id, "cost") === cost);
			writeFileSync(join(gates, gate), "");
		};
		writeFileSync(join(job.worktree, "a.txt"), "two\n");
		await open("one", "1.5000");
		await open("two", "1.9000");
		await endedThere(its, job.id);
		assert.deepEqual([begun(agent), told(agent)], [[[START("$2.00", "$0.00", "$2.00"), -1]], [[COMMIT("$1.50", "$2.00"), 2]]]);
		assert.deepEqual(errors(agent), [REFUSED("$1.90", "$2.00")]);
		await jobs.sweep();
		for (const gate of ["one", "two"]) rmSync(join(gates, gate));
		assert.equal(await jobs.continue(job.id, "Go on.", 4), undefined);
		await open("one", "3.4000");
		await open("two", "3.8000");
		await endedThere(its, job.id);
		assert.deepEqual([begun(agent).slice(1), told(agent).slice(1)], [[[START("$4.00", "$1.90", "$2.10"), -1]], [[COMMIT("$3.40", "$4.00"), 2]]]);
		assert.deepEqual(errors(agent).slice(1), [REFUSED("$3.80", "$4.00")]);
	});

test("a worker with no limit and a read-only kind's job get nothing, whatever they spend", async () => {
	const agent = fakeAgent({ steps: [{ message: "Spent.", cost: 1.9, stopReason: "toolUse" }, { tool: "read", args: { path: "a.txt" } }, { message: "Done." }] });
	const { home, jobs } = setup({ agent });
	const role = join(temporaryFolder(), "reviewer.md");
	writeFileSync(role, "# Reviewer\n");
	jobs.registerRole("delivery", { name: "reviewer", file: pathToFileURL(role), criteria: [] });
	jobs.registerKind("delivery", { name: "review", readOnly: true, role: "reviewer" });
	for (const request of [{ task: "Go.", budgetUsd: 0 }, { task: "Review.", kind: "review", budgetUsd: 2 }]) {
		const job = await jobs.spawn(request);
		await endedThere(home, job.id);
		assert.equal(read(home, job.id, "reason"), "finished");
	}
	assert.deepEqual([begun(agent), told(agent), errors(agent)], [[], [], []]);
});
