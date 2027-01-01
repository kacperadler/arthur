import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import fs, { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { userInfo } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { fakeHost, gitRepository } from "@arthur/core/testing";
import { startTime } from "../src/coordinator.ts";
import { orchestration } from "../src/orchestration.ts";

// AR0882: omp's eval kernel holds no ARTHUR_ variable, so a command it starts is known by its parents: the session whose
// agent, the pid and start time its coordinator.pid names, is the nearest of them. The processes in these tests are real.

const CLI = fileURLToPath(import.meta.resolve("@arthur/core/cli"));
const TERMINAL = `user:terminal:${userInfo().username}`;

type Box = { readonly folder: string; readonly session: (name?: string) => string; readonly pid: (name: string | undefined, text: string) => void; readonly by: (name: string) => string | undefined };

// The real core and orchestration, with the projects `shop` and `blog`, each with an agent in a chat of the channel `pager`,
// whose send answers the message it got. `who` says whom the command runs for and logs an event; `hire` spawns for a project.
function arthurFolder(): Box {
	// A project's jobs start from its repository's HEAD.
	const folder = gitRepository({ "doc.md": "# arthur who\n" });
	writeFileSync(
		join(folder, "arthur.config.ts"),
		`import { orchestration } from ${JSON.stringify(join(import.meta.dirname, "..", "src", "orchestration.ts"))};
const doc = new URL("./doc.md", import.meta.url);
const projects = { name: "projects", setup(host) {
	host.provide("projects", () => ["shop", "blog"].map((name) => ({ name, path: import.meta.dirname, folder: import.meta.dirname, prefix: name.slice(0, 2).toUpperCase(), pieces: { orchestration: { chat: { plugin: "pager", place: name } } } })));
	host.commands.register({ name: "who", doc, inJob: true, run: ({ project }) => {
		host.events.emit("ping", {});
		console.log(JSON.stringify([host.collect("actor")[0]?.actor ?? null, project ?? null]));
	} });
	host.commands.register({ name: "hire", doc, run: async ({ project }) => void (await host.jobs.spawn({ task: "Go.", project })) });
} };
const pager = { name: "pager", setup(host) { host.provide("channel.send", (message) => async () => message.place ?? "everywhere"); } };
export default { plugins: [orchestration({ coordinator: { tmux: { socket: import.meta.dirname + "/tmux" } } }), projects, pager] };
`,
	);
	const home = join(folder, ".arthur");
	const session = (name?: string) => (name === undefined ? join(home, "orchestration") : join(home, "orchestration", "agents", name));
	for (const name of [undefined, "shop", "blog"]) mkdirSync(session(name), { recursive: true });
	const pid = (name: string | undefined, text: string) => writeFileSync(join(session(name), "coordinator.pid"), text);
	// The last event of this name in the log, by whom.
	const by = (name: string): string | undefined => readFileSync(join(home, "events.jsonl"), "utf8").trim().split("\n").map((line) => JSON.parse(line)).findLast((event) => event.name === name)?.by.actor;
	return { folder, session, pid, by };
}

// An omp of a session, which starts its eval kernel once told to, its pid file written; the kernel holds its own short list
// of variables, no ARTHUR_ one, and runs what it was given.
const KERNEL = `process.exit(require("node:child_process").spawnSync(process.argv[1], process.argv.slice(2), { stdio: ["ignore", "inherit", "inherit"] }).status ?? 1)`;
const AGENT = `process.stdin.once("data", () => {
	const env = JSON.parse(process.argv[1]);
	process.exit(require("node:child_process").spawnSync(process.execPath, ["-e", ${JSON.stringify(KERNEL)}, ...process.argv.slice(2)], { env, stdio: ["ignore", "inherit", "inherit"] }).status ?? 1);
})`;

type Ran = { readonly status: number; readonly stdout: string; readonly stderr: string };

// `command` run by the eval kernel of an agent of the session `name`, whose pid file then names it; of none without `name`.
async function under(t: TestContext, box: Box, name: string | null | undefined, command: readonly string[], more: Readonly<Record<string, string>> = {}): Promise<Ran> {
	// Another time zone than `arthur run`'s, which wrote the pid file: the kernel may hold another.
	const env = { PATH: process.env.PATH ?? "", XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME ?? "", NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE ?? "", TZ: "XYZ-9", ...more };
	const agent = spawn(process.execPath, ["-e", AGENT, JSON.stringify(env), ...command], { cwd: box.folder, env, stdio: ["pipe", "pipe", "pipe"] });
	t.after(() => void agent.kill("SIGKILL"));
	const out = { stdout: "", stderr: "" };
	for (const stream of ["stdout", "stderr"] as const) agent[stream].setEncoding("utf8").on("data", (text: string) => void (out[stream] += text));
	const closed = once(agent, "close");
	if (name !== null) box.pid(name, `${agent.pid} ${startTime(String(agent.pid))}\n`);
	agent.stdin.end("go\n");
	const [status] = await closed;
	return { status: status as number, ...out };
}

const cli = (...args: string[]) => [process.execPath, CLI, ...args];
const answered = (actor: string | null, project: string | null): Ran => ({ status: 0, stdout: `${JSON.stringify([actor, project])}\n`, stderr: "" });

test("a command of an agent's eval kernel is that agent's: who acts, the event's actor, the default project and where arthur send goes", async (t) => {
	const box = arthurFolder();
	assert.deepEqual(await under(t, box, null, cli("who")), answered(null, null), "no pid file names a parent of it");
	assert.equal(box.by("ping"), TERMINAL);
	assert.deepEqual(await under(t, box, "shop", cli("who")), answered("agent:shop", "shop"));
	assert.deepEqual([box.by("ping"), box.by("command-ran")], ["agent:shop", "agent:shop"]);
	assert.deepEqual(await under(t, box, "shop", cli("who", "--project", "blog")), answered("agent:shop", "blog"), "--project wins");
	assert.deepEqual(await under(t, box, "shop", cli("send", "a.png")), { status: 0, stdout: "pager: shop\n", stderr: "" });
	rmSync(join(box.session("shop"), "coordinator.pid"));
	assert.deepEqual(await under(t, box, undefined, cli("who")), answered("coordinator", null), "the coordinator's agent");
	assert.deepEqual(await under(t, box, undefined, cli("send", "a.png")), { status: 0, stdout: "pager: everywhere\n", stderr: "" });
});

test("a spawn for another project from an agent's eval kernel is refused", async (t) => {
	const box = arthurFolder();
	const done = await under(t, box, "shop", cli("hire", "--project", "blog"));
	assert.deepEqual(done, { status: 1, stdout: "", stderr: "arthur hire: refused by orchestration: the agent of project shop spawns only shop's jobs, not blog's; the coordinator directs blog\n" });
});

test("a worker on no ticket from an agent's eval kernel is refused, a project agent's and the coordinator's", async (t) => {
	const reason = "an agent starts a worker only on an approved ticket, named on a line Ticket: spec/features/<id>-<slug>/ticket.md; its task names none: make one with arthur ticket new '<title>', get it approved, then spawn on it";
	for (const name of ["shop", undefined]) {
		const done = await under(t, arthurFolder(), name, cli("hire", "--project", "shop"));
		assert.deepEqual(done, { status: 1, stdout: "", stderr: `arthur hire: refused by orchestration: ${reason}\n` }, name ?? "the coordinator");
	}
});

test("the nearest of several agents above a command is its session", async (t) => {
	const box = arthurFolder();
	// This process stands for the coordinator's agent, above every agent the test starts.
	box.pid(undefined, `${process.pid} ${startTime(String(process.pid))}\n`);
	assert.deepEqual(await under(t, box, null, cli("who")), answered("coordinator", null));
	assert.deepEqual(await under(t, box, "blog", cli("who")), answered("agent:blog", "blog"));
});

test("a parent is no agent by a pid file of another start time, a broken one, or one that is a folder", async (t) => {
	const box = arthurFolder();
	for (const text of [`${process.pid} Thu Jan  1 00:00:00 2026\n`, `${process.pid}\n`, "not a pid file", ""]) {
		box.pid("shop", text);
		assert.deepEqual(await under(t, box, null, cli("who")), answered(null, null), JSON.stringify(text));
	}
	rmSync(join(box.session("shop"), "coordinator.pid"));
	mkdirSync(join(box.session("shop"), "coordinator.pid"));
	assert.deepEqual(await under(t, box, null, cli("who")), answered(null, null), "a folder");
	assert.equal(box.by("ping"), TERMINAL);
});

test("inside a job a command stays the job's, whatever agent runs above it", async (t) => {
	const box = arthurFolder();
	const done = await under(t, box, "shop", cli("who"), { ARTHUR_JOB: join(box.folder, "jobs", "2026-03-04-worker-0000abcd") });
	assert.deepEqual(done, answered(null, null));
	assert.equal(box.by("ping"), "job:2026-03-04-worker-0000abcd");
});

// A `ps` first on PATH that notes each call's arguments in `calls`, then runs `body`.
function fakePs(folder: string, body: string) {
	const [bin, calls] = [join(folder, "bin"), join(folder, "calls")];
	mkdirSync(bin);
	writeFileSync(join(bin, "ps"), `#!/bin/sh\necho "$*" >> '${calls}'\n${body}\n`);
	chmodSync(join(bin, "ps"), 0o755);
	return { PATH: `${bin}${delimiter}${process.env.PATH ?? ""}`, calls: () => (existsSync(calls) ? readFileSync(calls, "utf8").split("\n").filter(Boolean) : []) };
}

test("ps reads the parents once per command, and never when the variable names the session, which wins over them", async (t) => {
	const box = arthurFolder();
	const ps = fakePs(box.folder, 'exec /bin/ps "$@"');
	// `who` asks who acts many times: its event, its own question, the default project and its command-ran.
	assert.deepEqual(await under(t, box, "shop", cli("who"), { PATH: ps.PATH }), answered("agent:shop", "shop"));
	assert.deepEqual(ps.calls(), ["-A -o pid=,ppid=,lstart="]);
	rmSync(join(box.folder, "calls"));
	const named = await under(t, box, "shop", cli("who"), { PATH: ps.PATH, ARTHUR_ORCHESTRATION_FOLDER: box.session("blog") });
	assert.deepEqual(named, answered("agent:blog", "blog"));
	assert.deepEqual(ps.calls(), []);
});

test("a ps that lists pid 0 as its own parent, as some systems do, ends the walk up", async (t) => {
	const box = arthurFolder();
	const since = "Thu Jan  1 00:00:00 2026";
	const ps = fakePs(box.folder, `printf '    0     0 ${since}\\n%5d     0 ${since}\\n' ${process.pid}`);
	box.pid("shop", `${process.pid} ${since}\n`);
	const env = { PATH: ps.PATH, XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME ?? "", NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE ?? "" };
	const command = spawn(process.execPath, [CLI, "who"], { cwd: box.folder, env, stdio: ["ignore", "pipe", "inherit"] });
	t.after(() => void command.kill("SIGKILL"));
	let stdout = "";
	command.stdout.setEncoding("utf8").on("data", (text: string) => void (stdout += text));
	await once(command, "close");
	assert.equal(stdout, `${JSON.stringify(["agent:shop", "shop"])}\n`);
});

// The home whose job a scope names is the folder that holds the plugin's. `/proc/self/cgroup` is faked, so no scope is needed.
test("in the scope of a job this home holds, a command is no agent's, its variable and ARTHUR_JOB unset", async (t) => {
	const fake = fakeHost({ name: "orchestration" });
	await fake.setup(orchestration());
	for (const name of ["ARTHUR_JOB", "ARTHUR_ORCHESTRATION_FOLDER"]) {
		const saved = process.env[name];
		delete process.env[name];
		t.after(() => void (saved !== undefined && (process.env[name] = saved)));
	}
	const id = "2026-03-04-worker-0000abcd";
	const [exists, read] = [fs.existsSync, fs.readFileSync];
	t.mock.method(fs, "existsSync", (path: string) => path === "/proc/self/cgroup" || exists(path));
	t.mock.method(fs, "readFileSync", (...args: Parameters<typeof read>) => (args[0] === "/proc/self/cgroup" ? `0::/user.slice/arthur-job-${id}.scope\n` : read(...args)));
	syncBuiltinESMExports();
	t.after(() => (t.mock.restoreAll(), syncBuiltinESMExports()));
	writeFileSync(join(fake.host.folder, "coordinator.pid"), `${process.ppid} ${startTime(String(process.ppid))}\n`);
	assert.deepEqual(fake.collect("actor"), [{ actor: "coordinator", on: [] }], "a home without that job's record: another Arthur's job");
	mkdirSync(join(dirname(fake.host.folder), "jobs", id), { recursive: true });
	assert.deepEqual(fake.collect("actor"), [undefined]);
});
