import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from "node:fs";
import { userInfo } from "node:os";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { takeLock } from "@arthur/core/lock";
import { fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";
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
	assert.match(summary, /^\S.* read the board, tickets, jobs and open decisions, and hand over a new ticket or a branch$/);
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
	assert.deepEqual(answers[1].result.tools.map((each: { name: string }) => each.name), ["board", "ticket", "jobs", "job_log", "decisions", "ticket_new", "ticket_from_branch"]);
	assert.equal(answers[5].result.content[0].text, "no jobs of project shop", "--project's");
	assert.deepEqual(ran(folder), [["t3code", "command-ran", "mcp", 0]], "outside a thread too, and no single call");
	writeFileSync(join(folder, "in"), input.join(""));
	const fromFile = spawnSync(process.execPath, [CLI, "mcp", "--project", "shop"], { cwd: folder, encoding: "utf8", stdio: [openSync(join(folder, "in"), "r"), "pipe", "pipe"], env: environment() });
	assert.deepEqual([fromFile.status, fromFile.stdout, fromFile.stderr], [0, stdout, ""], "a file as its stdin");
});

test("a ticket handed over through arthur mcp waits in planning on --project's board, its event and its message to the coordinator logged by t3code", () => {
	const folder = arthurFolder("t3code()");
	const values = { title: "Mend the till", kind: "fix", description: "d", goal: "g", done_means: "m", scope_in: "s" };
	const [status, stdout, stderr] = arthur(folder, THREAD, request(1, "tools/call", { name: "ticket_new", arguments: values }), "mcp", "--project", "shop");
	assert.deepEqual([status, stderr, JSON.parse(stdout).result], [0, "", { content: [{ type: "text", text: "SH0001 planning spec/features/SH0001-mend-the-till/ticket.md" }] }]);
	assert.deepEqual(JSON.parse(readFileSync(join(folder, "spec", "build.json"), "utf8")).map((each: { id: string; status: string }) => [each.id, each.status]), [["SH0001", "planning"]]);
	assert.deepEqual(ran(folder).map(([actor, name]) => [actor, name]), [["t3code", "ticket-created"], ["t3code", "coordinator-message"], ["t3code", "command-ran"]]);
});

test("of hand-overs of one branch at once one is taken; its commit goes with the command that drops its ticket, no arthur run needed", async () => {
	const folder = arthurFolder("t3code()");
	gitRepository({ a: "1\n" }, folder, [["branch", "t3/x"], ["commit", "--quiet", "--allow-empty", "-m", "second"], ["checkout", "--quiet", "t3/x"], ["rm", "--quiet", "a"], ["commit", "--quiet", "-m", "gone"], ["checkout", "--quiet", "main"]]);
	const values = { title: "Mend the till", kind: "fix", description: "d", goal: "g", done_means: "m", scope_in: "s", branch: "t3/x" };
	const said = await Promise.all([1, 2, 3, 4].map(async () => {
		const server = spawn(process.execPath, [CLI, "mcp", "--project", "shop"], { cwd: folder, env: environment(THREAD), stdio: ["pipe", "pipe", "inherit"] });
		let out = "";
		server.stdout.setEncoding("utf8").on("data", (chunk) => (out += chunk));
		server.stdin.end(request(1, "tools/call", { name: "ticket_from_branch", arguments: values }));
		await once(server, "close");
		return JSON.parse(out).result.content[0].text as string;
	}));
	const kept = () => spawnSync("git", ["-C", folder, "for-each-ref", "--format=%(refname)", "refs/arthur"], { encoding: "utf8" }).stdout;
	assert.deepEqual(said.filter((each) => each.startsWith("SH0001 planning, from t3/x at ")).length, 1, said.join("\n"));
	assert.equal(said.filter((each) => each.startsWith("ticket_from_branch: branch: t3/x is handed over already, as SH0001, ")).length, 3, said.join("\n"));
	assert.equal(kept(), "refs/arthur/handover/SH0001\n");
	assert.deepEqual(arthur(folder, {}, "", "ticket", "status", "SH0001", "dropped").slice(0, 1), [0]);
	assert.equal(kept(), "");
});

test("arthur mcp takes the thread's folder from --from, else its own; any other argument but remove alone is wrong usage", () => {
	const folder = arthurFolder("t3code()");
	const board = request(1, "tools/call", { name: "board", arguments: {} });
	const said = (...args: string[]) => JSON.parse(arthur(folder, {}, board, "mcp", ...args)[1]).result.content[0].text;
	const refusal = (from: string) => `${from} belongs to the repository of no project: give project, one of acme, shop`;
	assert.equal(said(), refusal(folder));
	assert.equal(said("--from", "/nonexistent/x"), refusal("/nonexistent/x"));
	assert.equal(said("--from", "sub"), refusal(join(folder, "sub")));
	for (const args of [["--from"], ["--from", ""], ["--from", "/a", "b"], ["remove", "/a"], ["/a", "remove"], ["removed"]]) assert.deepEqual(arthur(folder, {}, board, "mcp", ...args), [2, "", "usage: arthur mcp [--from <folder>] [--project <name>] | arthur mcp remove\n"], args.join(" "));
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

test("arthur run puts the entry in T3 Code's settings, whose command answers for the thread's folder; doctor shows it and mcp remove takes it out", async (t) => {
	const folder = arthurFolder("t3code()");
	const T3CODE_HOME = temporaryFolder();
	const file = join(T3CODE_HOME, "userdata", "settings.json");
	const doctor = () => arthur(folder, { T3CODE_HOME }, "", "doctor")[1].split("\n").filter((line) => line.startsWith("t3code "));
	const costs = "without it: no T3 Code thread gets Arthur's tools; fix: ";
	assert.deepEqual(doctor(), [
		`t3code settings: missing: T3 Code is not installed: no ${dirname(file)}; ${costs}start T3 Code once so it makes its folder, or mend the file, then restart arthur run; without T3 Code on this server, take t3code out of arthur.config.ts`,
		"t3code entry: ok (not checked: see t3code settings)",
	]);
	mkdirSync(dirname(file));
	writeFileSync(file, '{ "theme": "dark" }\n');
	const next = ["t3code settings: ok", `t3code entry: ok (${file} has no entry arthur; arthur run writes it at its next start)`];
	assert.deepEqual(doctor(), next);
	assert.equal(readFileSync(file, "utf8"), '{ "theme": "dark" }\n', "only arthur run writes it");
	const daemon = spawn(process.execPath, [CLI, "run"], { cwd: folder, env: environment({ T3CODE_HOME }), stdio: ["ignore", "pipe", "inherit"] });
	// A failed assertion ends the test, not this process, which node would wait for.
	t.after(() => daemon.kill("SIGKILL"));
	let said = "";
	daemon.stdout.setEncoding("utf8").on("data", (chunk) => (said += chunk));
	await until("arthur run started", () => said.includes("arthur run: pid "));
	assert.doesNotMatch(said, /t3code (settings|entry)/, "no missing line at the start that writes it");
	const { theme, mcpServers: { arthur: { transport } } } = JSON.parse(readFileSync(file, "utf8"));
	assert.equal(theme, "dark");
	assert.deepEqual(doctor(), ["t3code settings: ok", "t3code entry: ok"]);
	// As T3 Code starts it: in the thread's folder, with the thread's variable.
	const at = temporaryFolder();
	const server = spawnSync(transport.command, transport.args, { cwd: at, encoding: "utf8", input: request(1, "tools/call", { name: "board", arguments: {} }), env: environment(THREAD) });
	assert.deepEqual([server.status, server.stderr, JSON.parse(server.stdout).result.content[0].text], [0, "", `${at} belongs to the repository of no project: give project, one of acme, shop`]);
	assert.deepEqual(arthur(folder, { T3CODE_HOME }, "", "mcp", "remove"), [0, `arthur mcp remove: took the entry arthur out of ${file}; now disable t3code in arthur.config.ts and restart arthur run, or its next start writes it again\n`, ""]);
	assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), { theme: "dark", mcpServers: {} });
	assert.deepEqual(doctor(), ["t3code settings: ok", `t3code entry: missing: ${file} has no entry arthur; ${costs}restart arthur run`]);
	daemon.kill("SIGTERM");
	assert.deepEqual(await once(daemon, "exit"), [0, null]);
	// A run.pid a crash left, its process gone.
	writeFileSync(join(folder, ".arthur", "run.pid"), `${daemon.pid} some-boot`);
	assert.deepEqual(doctor(), next);
	assert.deepEqual(ran(folder).filter(([, , command]) => command === "mcp"), [["t3code", "command-ran", "mcp", 0], [TERMINAL, "command-ran", "mcp", 0]]);
});

test("arthur mcp remove says why it left an entry; disabled, nothing is written and doctor has no line", () => {
	const T3CODE_HOME = temporaryFolder();
	const file = join(T3CODE_HOME, "userdata", "settings.json");
	mkdirSync(dirname(file));
	const mine = '{ "mcpServers": { "arthur": { "command": "mine" } } }';
	writeFileSync(file, mine);
	const folder = arthurFolder("t3code()");
	assert.deepEqual(arthur(folder, { T3CODE_HOME }, "", "mcp", "remove"), [1, "", `arthur mcp: the entry arthur of ${file} is not the plugin's, so it stays; take it out in T3 Code, Settings, Tools\n`]);
	assert.equal(readFileSync(file, "utf8"), mine);
	const off = arthurFolder("t3code({ enabled: false })");
	assert.doesNotMatch(arthur(off, { T3CODE_HOME }, "", "doctor")[1], /t3code/);
	assert.equal(existsSync(join(off, ".arthur", "t3code")), false);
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
