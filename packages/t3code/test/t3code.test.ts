import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { openSync, readFileSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { takeLock } from "@arthur/core/lock";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { checkOptions, summary, t3code, table, tools } from "../src/t3code.ts";
import { request } from "./client.ts";

// The t3code plugin against the fake host, then loaded by the real CLI beside a plugin of the test that stands for orchestration.

const CLI = fileURLToPath(import.meta.resolve("@arthur/core/cli"));
const TERMINAL = `user:terminal:${userInfo().username}`;
const REFUSAL = "refused in a process started from T3 Code: it runs only the commands a job may run, and arthur mcp; run it in a terminal outside T3 Code, or ask the coordinator";

// `T3CODE_THREAD_ID` and `ARTHUR_JOB` in this process for one test.
function thread(t: TestContext, id: string | undefined): void {
	const before = { T3CODE_THREAD_ID: process.env.T3CODE_THREAD_ID, ARTHUR_JOB: process.env.ARTHUR_JOB };
	const set = (values: typeof before) => { for (const [name, value] of Object.entries(values)) if (value === undefined) delete process.env[name]; else process.env[name] = value; };
	set({ T3CODE_THREAD_ID: id, ARTHUR_JOB: undefined });
	t.after(() => set(before));
}

test("t3code refuses an option it does not know; its options file names no option, no tool and what it is in one line", () => {
	assert.deepEqual(checkOptions({ nope: 1 }), [{ path: "nope", problem: "unknown option; t3code has no options but enabled" }]);
	assert.deepEqual([checkOptions({}), table, tools], [[], {}, []]);
	assert.match(summary, /^\S.*\S$/);
	const { check, module } = t3code();
	assert.deepEqual([check, module], [checkOptions, new URL("../src/t3code.ts", import.meta.url).href], "the host asks its check and watches its package");
});

test("the actor is t3code in a thread, never in the process that holds run.pid, nor outside a thread", async (t) => {
	thread(t, "8e37eafb");
	const fake = fakeHost({ name: "t3code" });
	await fake.setup(t3code());
	assert.deepEqual(fake.host.events.emit("ping", {}).by, { actor: "t3code" });
	const daemon = takeLock(join(dirname(fake.host.folder), "run.pid"));
	assert.ok("release" in daemon);
	assert.deepEqual(fake.host.events.emit("ping", {}).by, { actor: "plugin:t3code" });
	daemon.release();
	thread(t, undefined);
	const outside = fakeHost({ name: "t3code" });
	await outside.setup(t3code());
	assert.deepEqual(outside.host.events.emit("ping", {}).by, { actor: TERMINAL });
});

test("in a thread a command is refused unless a job may run it, and then it runs as in a job; outside one nothing is", async (t) => {
	thread(t, "8e37eafb");
	const fake = fakeHost({ name: "t3code" });
	await fake.setup(t3code());
	const asked = (command: string, inJob: boolean) => fake.call("command.refuse", { command, inJob });
	for (const command of ["spawn", "merge", "decision"]) assert.equal(asked(command, false), REFUSAL);
	assert.equal(asked("mcp", false), undefined);
	assert.equal(process.env.ARTHUR_JOB, undefined);
	assert.equal(asked("jobs", true), undefined);
	assert.equal(process.env.ARTHUR_JOB, "t3code-thread");
	process.env.ARTHUR_JOB = "/home/a/jobs/x";
	assert.equal(asked("jobs", true), undefined);
	assert.equal(process.env.ARTHUR_JOB, "/home/a/jobs/x", "a job's own stays");
	thread(t, undefined);
	const outside = fakeHost({ name: "t3code" });
	await outside.setup(t3code());
	for (const inJob of [true, false]) assert.equal(outside.call("command.refuse", { command: "spawn", inJob }), undefined);
	assert.equal(process.env.ARTHUR_JOB, undefined);
});

// A config that loads t3code as `plugin` says. `who`, which a job may run, prints the job its process says it is in; `act` is for no job.
function arthurFolder(plugin: string): string {
	const folder = temporaryFolder();
	writeFileSync(join(folder, "doc.md"), "# a command\n");
	writeFileSync(join(folder, "arthur.config.ts"), `import { insideJob } from ${JSON.stringify(import.meta.resolve("@arthur/core/inside-job"))};
import { t3code } from ${JSON.stringify(new URL("../src/t3code.ts", import.meta.url).href)};
const doc = new URL("./doc.md", import.meta.url);
export default { plugins: [{ name: "orchestration", setup(host) {
	host.provide("projects", () => [{ name: "acme", path: import.meta.dirname, prefix: "AC" }, { name: "shop", path: import.meta.dirname, prefix: "SH" }]);
	host.provide("decision.entries", () => []);
	host.commands.register({ name: "who", doc, inJob: true, run: () => console.log(String(insideJob(undefined, ""))) });
	host.commands.register({ name: "act", doc, run: () => console.log("acted") });
} }, ${plugin}].filter(Boolean) };
`);
	return folder;
}

const environment = (more: Readonly<Record<string, string>> = {}) => ({ PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME ?? "", NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE ?? "", T3CODE_HOME: "/nonexistent", ...more });
function arthur(folder: string, env: Readonly<Record<string, string>>, input: string, ...args: string[]): [number | null, string, string] {
	const run = spawnSync(process.execPath, [CLI, ...args], { cwd: folder, encoding: "utf8", input, env: environment(env) });
	return [run.status, run.stdout, run.stderr];
}
const THREAD = { T3CODE_THREAD_ID: "8e37eafb" };
// Who ran what, as the event log has it.
const ran = (folder: string) => readFileSync(join(folder, ".arthur", "events.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)).map(({ by, name, data }) => [by.actor, name, data.command, data.code]);

test("arthur mcp answers over stdio, each stdout line JSON-RPC, and ends with its stdin, logged once by t3code", () => {
	const folder = arthurFolder("t3code()");
	const calls = [["board", {}], ["ticket", { id: "AC0001" }], ["jobs", {}], ["job_log", { id: "x" }], ["decisions", {}]].map(([name, values], at) => request(at + 3, "tools/call", { name, arguments: values }));
	const input = [request(1, "initialize", { protocolVersion: "2025-06-18" }), `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`, request(2, "tools/list"), "{nope\n", ...calls];
	const [status, stdout, stderr] = arthur(folder, {}, input.join(""), "mcp", "--project", "shop");
	assert.deepEqual([status, stderr], [0, ""]);
	const answers = stdout.trimEnd().split("\n").map((line) => JSON.parse(line));
	assert.ok(stdout.endsWith("\n") && answers.every((each) => each.jsonrpc === "2.0" && ("result" in each) !== ("error" in each)));
	assert.deepEqual(answers.map((each) => each.id), [1, 2, null, 3, 4, 5, 6, 7]);
	assert.deepEqual(answers[1].result.tools.map((each: { name: string }) => each.name), ["board", "ticket", "jobs", "job_log", "decisions"]);
	assert.equal(answers[5].result.content[0].text, "no jobs of project shop", "--project's");
	assert.deepEqual(ran(folder), [["t3code", "command-ran", "mcp", 0]], "outside a thread too, and no single call");
	writeFileSync(join(folder, "in"), input.join(""));
	const fromFile = spawnSync(process.execPath, [CLI, "mcp", "--project", "shop"], { cwd: folder, encoding: "utf8", stdio: [openSync(join(folder, "in"), "r"), "pipe", "pipe"], env: environment() });
	assert.deepEqual([fromFile.status, fromFile.stdout, fromFile.stderr], [0, stdout, ""], "a file as its stdin");
});

test("arthur mcp takes the thread's folder from --from, else its own; any other argument is wrong usage", () => {
	const folder = arthurFolder("t3code()");
	const board = request(1, "tools/call", { name: "board", arguments: {} });
	const said = (...args: string[]) => JSON.parse(arthur(folder, {}, board, "mcp", ...args)[1]).result.content[0].text;
	const refusal = (from: string) => `${from} belongs to the repository of no project: give project, one of acme, shop`;
	assert.equal(said(), refusal(folder));
	assert.equal(said("--from", "/nonexistent/x"), refusal("/nonexistent/x"));
	assert.equal(said("--from", "sub"), refusal(join(folder, "sub")));
	for (const args of [["--from"], ["--from", ""], ["--from", "/a", "b"], ["remove"], ["remove", "/a"]]) assert.deepEqual(arthur(folder, {}, board, "mcp", ...args), [2, "", "usage: arthur mcp [--from <folder>] [--project <name>]\n"], args.join(" "));
});

test("SIGTERM ends arthur mcp as its stdin's end does, its command logged", async () => {
	const folder = arthurFolder("t3code()");
	const server = spawn(process.execPath, [CLI, "mcp"], { cwd: folder, env: environment(), stdio: ["pipe", "pipe", "inherit"] });
	server.stdin.write(request(1, "ping"));
	await once(server.stdout, "data");
	server.kill("SIGTERM");
	assert.deepEqual(await once(server, "exit"), [0, null]);
	assert.deepEqual(ran(folder), [["t3code", "command-ran", "mcp", 0]]);
});

test("in a T3 thread the CLI runs what a job may run, as in a job, and refuses the rest, spawn, ticket, run and a plugin's own; each is t3code's", () => {
	const folder = arthurFolder("t3code()");
	for (const args of [["spawn", "Go."], ["ticket", "new", "Mine"], ["stopall"], ["run"], ["act"]]) assert.deepEqual(arthur(folder, THREAD, "", ...args), [1, "", `arthur ${args[0]}: ${REFUSAL}\n`]);
	assert.deepEqual(arthur(folder, THREAD, "", "who"), [0, "t3code-thread\n", ""]);
	assert.equal(arthur(folder, THREAD, "", "jobs")[1], "no jobs\n");
	assert.equal(arthur(folder, THREAD, "", "spawn", "--help")[0], 0);
	const home = join(folder, ".arthur");
	assert.deepEqual(arthur(folder, THREAD, "", "remote-job", "stop", home, "2026-10-16-worker-0000000a"), [1, "", "arthur remote-job stop: refused inside a job t3code-thread: a job runs only the commands its role needs; put what the coordinator should do in your final message\n"]);
	assert.deepEqual(ran(folder), [["spawn", 1], ["ticket", 1], ["stopall", 1], ["run", 1], ["act", 1], ["who", 0], ["jobs", 0], ["remote-job", 1]].map(([name, code]) => ["t3code", "command-ran", name, code]));
	assert.deepEqual(arthur(folder, {}, "", "act"), [0, "acted\n", ""], "outside a thread it runs");
	assert.deepEqual(ran(folder).at(-1), [TERMINAL, "command-ran", "act", 0]);
});

test("disabled or absent, arthur mcp is one line on stderr and exit 2, help lacks it, and a T3 thread is refused nothing and is no actor", () => {
	for (const plugin of ["t3code({ enabled: false })", "undefined"]) {
		const folder = arthurFolder(plugin);
		assert.deepEqual(arthur(folder, THREAD, request(1, "ping"), "mcp"), [2, "", "arthur: unknown command mcp; arthur help lists the commands\n"]);
		assert.doesNotMatch(arthur(folder, THREAD, "", "help")[1], /\bmcp\b/);
		assert.deepEqual(arthur(folder, THREAD, "", "act"), [0, "acted\n", ""]);
		assert.deepEqual(arthur(folder, THREAD, "", "who"), [0, "undefined\n", ""]);
		assert.deepEqual(ran(folder).map(([actor]) => actor), [TERMINAL, TERMINAL, TERMINAL]);
	}
	assert.match(arthur(arthurFolder("t3code()"), {}, "", "help")[1], /\bmcp\b/);
});
