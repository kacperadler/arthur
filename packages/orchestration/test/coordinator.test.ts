import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { type TestContext, test } from "node:test";
import { type AgentRun, fakeAgent, type FakeHost, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import type { LoadedConfig } from "@arthur/core";
import { supervise } from "../src/coordinator.ts";
import { coordinatorOptions } from "../src/orchestration-options.ts";
import { type OrchestrationOptions, orchestration } from "../src/orchestration.ts";
import { endCoordinator } from "./coordinator-end.ts";
import { NO_UNIX_SOCKET } from "./unix-socket.ts";

const ENV_GUARD = fileURLToPath(import.meta.resolve("@arthur/core/env-guard"));
const INBOX = fileURLToPath(new URL("../src/inbox-extension.ts", import.meta.url));
const CONTEXT = fileURLToPath(new URL("../src/context-extension.ts", import.meta.url));
const CLI = fileURLToPath(import.meta.resolve("@arthur/core/plugin").replace(/plugin\.ts$/, "cli.ts"));
const PATH = process.env.PATH ?? "";

// What the plugin printed, each line with the time it came.
type Line = { readonly at: number; readonly text: string };

// The plugin set up on a fake host with its tmux server on a socket in the test's folder, the agent `omp` on `PATH` being
// `agent` (a fake's path), and its output caught; `more` holds its `mcp` option and its set variables. Its server is killed
// and `PATH` restored when the test ends.
type More = { readonly mcp?: OrchestrationOptions["mcp"]; readonly env?: Readonly<Record<string, string>> };
async function load(t: TestContext, agent: string, coordinator: NonNullable<OrchestrationOptions["coordinator"]> = {}, root?: string, roles?: OrchestrationOptions["roles"], more: More = {}) {
	const socket = join(temporaryFolder(), "tmux.sock");
	const options: OrchestrationOptions = { coordinator: { exitWaitSeconds: 1, restartDelaySeconds: 1, ...coordinator, tmux: { session: "coord", socket, ...coordinator.tmux } }, roles, mcp: more.mcp };
	const tmuxSocket = options.coordinator?.tmux?.socket ?? socket;
	process.env.PATH = `${dirname(agent)}${delimiter}${PATH}`;
	const [out, err] = [[] as Line[], [] as Line[]];
	t.mock.method(console, "log", (text: string) => out.push({ at: Date.now(), text }));
	t.mock.method(console, "error", (text: string) => err.push({ at: Date.now(), text }));
	const fake = fakeHost({ name: "orchestration", root, env: more.env });
	const plugin = orchestration(options);
	await fake.setup({ setup: (host) => plugin.setup({ ...host, options }) });
	t.after(() => void (process.env.PATH = PATH));
	endCoordinator(t, tmuxSocket, plugin);
	return { fake, plugin, socket: tmuxSocket, out, err, starts: () => starts(agent) };
}

function tmux(socket: string, ...args: string[]) {
	return spawnSync("tmux", [socket.includes("/") ? "-S" : "-L", socket, ...args], { encoding: "utf8" });
}

// The fake agent's starts, from `starts.jsonl` beside it: whole lines only, as `>>` makes the file before `echo` writes its line.
function starts(agent: string): { pid: number; cwd: string; args: string[] }[] {
	const file = join(dirname(agent), "starts.jsonl");
	return existsSync(file) ? readFileSync(file, "utf8").split("\n").slice(0, -1).map((line) => JSON.parse(line)) : [];
}

// A command the plugin registered, run as the CLI would, with what it printed.
async function command(fake: FakeHost, name: string, args: string[], lines: { out: Line[]; err: Line[] }) {
	const [before, errors] = [lines.out.length, lines.err.length];
	const code = (await fake.commands.find((each) => each.name === name)?.run({ args, project: undefined })) ?? 0;
	return { code, out: lines.out.slice(before).map((line) => line.text), err: lines.err.slice(errors).map((line) => line.text) };
}

// A fake agent that stays until `release` exists in its folder.
function waiting(steps: AgentRun["steps"] = []): { agent: string; release: () => void } {
	const folder = temporaryFolder();
	const agent = fakeAgent({ steps: [...steps, { waitFor: join(folder, "release") }] });
	return { agent, release: () => writeFileSync(join(folder, "release"), "") };
}

test("the coordinator is one interactive omp in its tmux session, with --continue, its model, thinking and quick model, the env guard and its context", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	const { fake, plugin, socket, starts } = await load(t, agent, { model: "anthropic/claude-opus-5-5", thinking: "high" }, undefined, { quick: { model: "anthropic/claude-haiku-5-5" } });
	await plugin.start?.();
	await until("the coordinator's start", () => starts().length === 1);
	const [start] = starts();
	const models = ["--model", "anthropic/claude-opus-5-5", "--thinking", "high", "--smol", "anthropic/claude-haiku-5-5"];
	assert.deepEqual(start?.args, ["--continue", "--auto-approve", ...models, "--session-dir", join(fake.host.folder, "sessions"), "-e", ENV_GUARD, "-e", INBOX, "-e", CONTEXT]);
	assert.equal(start?.cwd, process.cwd());
	assert.equal(existsSync(join(fake.host.folder, "mcp")), false, "no mcp option: no MCP folder");
	// The context extension runs `arthur coordinator context` with this node, in the agent's folder, before each turn.
	const command = tmux(socket, "show-environment", "-t", "=coord", "ARTHUR_ORCHESTRATION_CONTEXT").stdout.trim();
	assert.equal(command, `ARTHUR_ORCHESTRATION_CONTEXT=${JSON.stringify([process.execPath, CLI, "coordinator", "context"])}`);
	assert.equal(tmux(socket, "display-message", "-p", "-t", "=coord:", "#{pane_pid}").stdout.trim(), String(start?.pid));
	// A second start while it runs is not made: one coordinator.
	await sleep(1500);
	assert.equal(starts().length, 1);
	await plugin.stop?.();
	assert.notEqual(tmux(socket, "has-session", "-t", "=coord").status, 0, "arthur run's stop ends the session");
	await sleep(1500);
	assert.equal(starts().length, 1, "nothing starts it after arthur run stopped");
});

test("another plugin's coordinator.extension loads after orchestration's own, with its variables; no answer adds nothing, one of another shape is left out, named", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	const extension = join(temporaryFolder(), "session-extension.ts");
	writeFileSync(extension, "export default () => {};\n");
	const { fake, plugin, socket, err, starts } = await load(t, agent);
	fake.provide("coordinator.extension", () => ({ file: extension, env: { ARTHUR_SESSION_FOLDER: "/home/arthur/.arthur/session" } }));
	for (const answer of [{ file: "session-extension.ts", env: {} }, { file: extension, env: { HOME: "/" } }, { file: extension }, undefined])
		fake.provide("coordinator.extension", () => answer);
	fake.provide("coordinator.extension", () => {
		throw new Error("no folder");
	});
	await plugin.start?.();
	await until("the coordinator's start", () => starts().length === 1);
	assert.deepEqual(starts()[0]?.args.slice(-8), ["-e", ENV_GUARD, "-e", INBOX, "-e", CONTEXT, "-e", extension]);
	assert.equal(tmux(socket, "show-environment", "-t", "=coord", "ARTHUR_SESSION_FOLDER").stdout.trim(), "ARTHUR_SESSION_FOLDER=/home/arthur/.arthur/session");
	const shape = "expected { file, env }: the absolute path of an existing file, and ARTHUR_* variables with text values";
	assert.deepEqual(
		err.map((line) => line.text),
		[...Array.from({ length: 3 }, () => `orchestration: the coordinator.extension of test is left out: ${shape}`), "orchestration: the coordinator.extension of test is left out: no folder"],
	);
});

// AR0434: the redaction by name reads `arthur run`'s environment, so omp holds that one, not the global one of a tmux server
// started earlier from another shell and kept by another session (`sleep`, so no shell of the host ends it). AR0465: the value
// given again is in no process's argv, as `tmux` on `PATH` logging each client's arguments before it runs the real one shows;
// it refuses the first `new-session` of the coordinator, so a failed start leaves `update-environment` as it was too.
test("the coordinator's agent holds arthur run's environment only: a name only the server's global environment holds is not in it, one it holds with another value has arthur run's, in no argv", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	t.after(() => void delete process.env.ARTHUR_TEST_SECRET);
	const secret = `arthur-run-${process.pid}`;
	process.env.ARTHUR_TEST_SECRET = secret;
	const { plugin, socket, err, starts } = await load(t, agent);
	const wrapper = temporaryFolder();
	const [log, failed] = [join(wrapper, "argv.log"), join(wrapper, "failed")];
	const real = spawnSync("sh", ["-c", "command -v tmux"], { encoding: "utf8" }).stdout.trim();
	const once = `case " $* " in *" new-session "*" -s coord "*) [ -e '${failed}' ] || { : > '${failed}'; echo 'refused once by the test' >&2; exit 1; } ;; esac`;
	writeFileSync(join(wrapper, "tmux"), `#!/bin/sh\nprintf '%s\\n' "$*" >> '${log}'\n${once}\nexec '${real}' "$@"\n`, { mode: 0o755 });
	process.env.PATH = `${wrapper}${delimiter}${process.env.PATH}`;
	tmux(socket, "new-session", "-d", "-s", "other", "sleep", "600");
	tmux(socket, "set-environment", "-g", "ARTHUR_TEST_TOKEN", "short-val");
	tmux(socket, "set-environment", "-g", "ARTHUR_TEST_SECRET", "stale");
	assert.equal(tmux(socket, "show-environment", "-g", "ARTHUR_TEST_TOKEN").stdout.trim(), "ARTHUR_TEST_TOKEN=short-val", "the server runs before the start");
	const options = tmux(socket, "show-options", "-g", "update-environment").stdout;
	await plugin.start?.();
	const refused = "orchestration: coordinator start failed: tmux new-session: refused once by the test; trying again in 1 s";
	await until("the first start's failure", () => err.some((line) => line.text === refused));
	assert.equal(starts().length, 0);
	assert.equal(tmux(socket, "show-options", "-g", "update-environment").stdout, options, "a failed start leaves update-environment as it was");
	await until("the coordinator's start", () => starts().length === 1);
	const environment = readFileSync(`/proc/${starts()[0]?.pid}/environ`, "utf8").split("\0");
	assert.equal(environment.filter((variable) => variable.startsWith("ARTHUR_TEST_TOKEN=")).length, 0);
	assert.deepEqual(environment.filter((variable) => variable.startsWith("ARTHUR_TEST_SECRET=")), [`ARTHUR_TEST_SECRET=${secret}`]);
	assert.match(tmux(socket, "show-environment", "-g").stdout, /^PATH=/m, "a name arthur run holds stays in the server's global environment");
	const argv = readFileSync(log, "utf8").split("\n");
	assert.ok(argv.some((line) => line.includes("new-session") && line.includes("-s coord")), "the start ran through the logging tmux");
	assert.deepEqual(argv.filter((line) => line.includes(secret)), [], "the value is in no tmux client's argv");
	assert.equal(starts()[0]?.args.some((arg) => arg.includes(secret)), false, "nor in the agent's");
	assert.equal(tmux(socket, "show-options", "-g", "update-environment").stdout, options, "update-environment is as it was");
});

test("the coordinator gets its MCP servers through --plugin-dir, its own list over all; with none its folder is removed and no flag is added", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	const web = { url: "https://example.com/mcp", headers: { Authorization: { valueEnv: "ARTHUR_ORCHESTRATION_WEB_TOKEN" } } };
	const mcp = { servers: { docs: { command: "docs-mcp" }, web }, all: ["docs"], roles: { coordinator: ["web"], worker: [] } };
	const { fake, plugin, socket, starts } = await load(t, agent, {}, undefined, undefined, { mcp, env: { ARTHUR_ORCHESTRATION_WEB_TOKEN: "Bearer s3cret" } });
	await plugin.start?.();
	await until("the coordinator's start", () => starts().length === 1);
	const folder = join(fake.host.folder, "mcp");
	assert.deepEqual(starts()[0]?.args.slice(-8), ["-e", ENV_GUARD, "-e", INBOX, "-e", CONTEXT, "--plugin-dir", folder]);
	assert.deepEqual(JSON.parse(readFileSync(join(folder, ".mcp.json"), "utf8")), { mcpServers: { web: { type: "http", url: "https://example.com/mcp", headers: { Authorization: "Bearer s3cret" } } } });
	assert.deepEqual([readFileSync(join(folder, ".claude-plugin/plugin.json"), "utf8"), statSync(join(folder, ".mcp.json")).mode & 0o777], ['{ "name": "arthur" }\n', 0o600]);
	await plugin.stop?.();
	// The next `arthur run`, without the option.
	const again = supervise(coordinatorOptions({ coordinator: { tmux: { session: "coord", socket }, exitWaitSeconds: 1, restartDelaySeconds: 1 } }), fake.host.folder, "omp");
	endCoordinator(t, socket, again);
	await until("the next start", () => starts().length === 2);
	await again.stop();
	assert.deepEqual([existsSync(folder), starts()[1]?.args.includes("--plugin-dir")], [false, false]);
});

test("a coordinator that ends is started again after restartDelaySeconds, and one crashing in a loop never faster", { skip: NO_UNIX_SOCKET }, async (t) => {
	const agent = fakeAgent({ steps: [{ stderr: "crash" }], exitCode: 1 });
	const { plugin, out, starts } = await load(t, agent, { restartDelaySeconds: 1 });
	await plugin.start?.();
	await until("three starts", () => starts().length >= 3);
	await plugin.stop?.();
	const started = out.filter((line) => line.text.startsWith("orchestration: coordinator started: omp (pid "));
	assert.ok(started.length >= 3);
	for (const [index, line] of started.entries()) if (index > 0) assert.ok(line.at - (started[index - 1]?.at ?? 0) >= 1000, `starts ${index} and ${index + 1} came ${line.at - (started[index - 1]?.at ?? 0)} ms apart`);
	assert.ok(out.some((line) => line.text === "orchestration: the coordinator ended; starting it again in 1 s"));
});

// AR0622: the restart guard ended the coordinator and sent arthur run SIGTERM; this plugin's stop came later, the agent meanwhile
// started again. A tmux that fails every call, so each start fails and is tried again after the delay, until the signal.
test("from arthur run's SIGTERM or SIGINT on, the coordinator is not started again; its stop leaves no listener", async (t) => {
	const said: string[] = [];
	for (const method of ["log", "error"] as const) t.mock.method(console, method, (text: string) => void said.push(text));
	const agent = fakeAgent({ steps: [] });
	writeFileSync(join(dirname(agent), "tmux"), `#!/bin/sh\necho "stub tmux: no server" >&2\nexit 1\n`, { mode: 0o755 });
	process.env.PATH = `${dirname(agent)}${delimiter}${PATH}`;
	t.after(() => void (process.env.PATH = PATH));
	const failed = (seconds: number) => `orchestration: coordinator start failed: tmux new-session: stub tmux: no server; trying again in ${seconds} s`;
	const count = (seconds: number) => said.filter((line) => line === failed(seconds)).length;
	const watch = (seconds: number) => {
		const supervisor = supervise(coordinatorOptions({ coordinator: { tmux: { session: "coord", socket: `arthur-test-${process.pid}` }, restartDelaySeconds: seconds } }), temporaryFolder(), "omp");
		t.after(() => supervisor.stop());
		return supervisor;
	};
	const before = [process.listenerCount("SIGTERM"), process.listenerCount("SIGINT")];
	for (const signal of ["SIGTERM", "SIGINT"] as const) {
		const supervisor = watch(1);
		await until("a start, and one a second later", () => count(1) === 2);
		process.emit(signal);
		// The clock, started after the signal: its second start comes 2 s on, past the 1 s and the poll a third of the first would take.
		const clock = watch(2);
		await until("the clock's second start", () => count(2) === 2);
		assert.equal(count(1), 2, signal);
		await Promise.all([supervisor.stop(), clock.stop()]);
		assert.deepEqual([process.listenerCount("SIGTERM"), process.listenerCount("SIGINT")], before, signal);
		said.splice(0);
	}
});

test("arthur run's start sends the notice of a job's question that a crash left unsent (job-states.test.ts has its cases)", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	const { fake, plugin, starts } = await load(t, agent);
	// A crash while the question waited: the event logged, its handler's lock left to a dead pid.
	const id = "2026-10-22-worker-0000abcd";
	const seq = (fake.host.events.read(1).at(-1)?.seq ?? 0) + 1;
	const event = { seq, time: new Date().toISOString(), plugin: "core", name: "job-state", data: { id, project: "demo", ticket: null, machine: "local", from: "working", to: "blocked", reason: "user: May I?" } };
	appendFileSync(join(dirname(fake.host.folder), "events.jsonl"), `${JSON.stringify(event)}\n`);
	mkdirSync(join(fake.host.folder, "asked"));
	writeFileSync(join(fake.host.folder, "asked", `${seq}-${Date.parse(event.time)}.lock`), String(spawnSync(process.execPath, ["-e", ""]).pid));
	await plugin.start?.();
	await until("the coordinator's start", () => starts().length === 1);
	assert.deepEqual(fake.emitted.filter((each) => each.name === "notice").map((each) => each.data), [{ text: `${id} asks: May I?`, blocked: id }], "no project list: no decision");
});

test("coordinator.restart ends the session; the next start is a fresh conversation after fresh: true, once, and goes on with --continue after fresh: false", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	const { fake, plugin, out, starts } = await load(t, agent);
	await plugin.start?.();
	await until("the first start", () => starts().length === 1);
	fake.call("coordinator.restart", { fresh: true });
	await until("the fresh start", () => starts().length === 2);
	assert.deepEqual(starts()[1]?.args.slice(0, 3), ["--auto-approve", "--session-dir", join(fake.host.folder, "sessions")], "no --continue, in its own folder");
	await until("its line", () => out.some((line) => line.text === `orchestration: coordinator started: omp (pid ${starts()[1]?.pid}) in tmux session coord, a fresh conversation`));
	assert.equal(existsSync(join(fake.host.folder, "fresh")), false, "the mark is gone once the fresh start is made");
	fake.call("coordinator.restart", { fresh: false });
	await until("the next start", () => starts().length === 3);
	assert.equal(starts()[2]?.args[0], "--continue");
	assert.throws(() => fake.call("coordinator.restart", { fresh: "yes" }), { message: 'coordinator.restart: expected { fresh: true | false, session?: one of coordinator }, got {"fresh":"yes"}' });
	await sleep(1500);
	assert.equal(starts().length, 3, "a refused call ends nothing");
});

test("a previous omp still alive after exitWaitSeconds refuses the start, logged, and the start is tried again until it exits", { skip: NO_UNIX_SOCKET }, async (t) => {
	// The first start ignores the hangup tmux sends when its session is killed, and stays until `release`.
	const folder = temporaryFolder();
	const agent = join(folder, "omp");
	writeFileSync(
		agent,
		`#!/bin/sh\necho "{\\"pid\\": $$, \\"cwd\\": \\"$PWD\\", \\"args\\": []}" >> "${folder}/starts.jsonl"\n` +
			`if [ ! -e "${folder}/first" ]; then : > "${folder}/first"; trap '' HUP; until [ -e "${folder}/release" ]; do sleep 0.1; done; else sleep 60; fi\n`,
		{ mode: 0o755 },
	);
	t.after(() => writeFileSync(join(folder, "release"), ""));
	const { plugin, socket, out, err, starts } = await load(t, agent, { exitWaitSeconds: 1, restartDelaySeconds: 1 });
	await plugin.start?.();
	await until("the first start", () => starts().length === 1);
	const [first] = starts();
	tmux(socket, "kill-session", "-t", "=coord");
	await until("two refusals", () => err.filter((line) => line.text.includes("coordinator start refused")).length >= 2);
	// At least exitWaitSeconds; a slow runner may wait longer before it looks again.
	assert.match(err[0]?.text ?? "", new RegExp(`^orchestration: coordinator start refused: the previous omp \\(pid ${first?.pid}\\) is still running [1-9]\\d*\\.\\d s later; trying again in 1 s$`));
	assert.equal(starts().length, 1, "no second omp beside the first");
	const released = Date.now();
	writeFileSync(join(folder, "release"), "");
	await until("the second start", () => starts().length === 2);
	assert.ok((out.find((line) => line.text.startsWith("orchestration: coordinator started:") && line.at >= released)?.at ?? 0) >= released);
	assert.equal(spawnSync("kill", ["-0", String(first?.pid)]).status, 1, "the previous omp had exited");
});

test("arthur coordinator stop ends the session and keeps it stopped until arthur run starts again; attach then says so", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	const { fake, plugin, socket, out, err, starts } = await load(t, agent, { tmux: { socket: `arthur-test-${process.pid}` } });
	const lines = { out, err };
	await plugin.start?.();
	await until("the start", () => starts().length === 1);
	assert.deepEqual(await command(fake, "coordinator", ["stop"], lines), {
		code: 0,
		out: [`arthur coordinator stop: tmux session coord (socket ${socket}) ended; it stays stopped until arthur run starts again`],
		err: [],
	});
	await until("the end seen", () => out.some((line) => line.text.includes("arthur coordinator stop asked, so it stays stopped")));
	await sleep(1500);
	assert.equal(starts().length, 1);
	assert.deepEqual(await command(fake, "attach", [], lines), {
		code: 1,
		out: [],
		err: [`arthur attach: no coordinator: tmux session coord (socket ${socket}) is not running; arthur coordinator stop stopped it until arthur run starts again`],
	});
	// A second stop with nothing running says so, and keeps the mark.
	assert.deepEqual((await command(fake, "coordinator", ["stop"], lines)).out, [`arthur coordinator stop: tmux session coord (socket ${socket}) was not running; it stays stopped until arthur run starts again`]);
	await plugin.stop?.();
	await plugin.start?.();
	await until("the start after arthur run started again", () => starts().length === 2);
});

test("arthur attach with no session says so; a project without an agent is refused; wrong usage of either command exits 2", async (t) => {
	const { fake, out, err } = await load(t, fakeAgent({ steps: [] }));
	const lines = { out, err };
	const { code, err: said } = await command(fake, "attach", [], lines);
	assert.equal(code, 1);
	assert.match(said[0] ?? "", /^arthur attach: no coordinator: tmux session coord \(socket .*tmux\.sock\) is not running; arthur run starts it$/);
	const none = "has no agent (no orchestration.project({ chat }) in its project file); projects with one: none";
	assert.deepEqual(await command(fake, "attach", ["now"], lines), { code: 1, out: [], err: [`arthur attach: project now ${none}`] });
	assert.deepEqual(await command(fake, "coordinator", ["stop", "now"], lines), { code: 1, out: [], err: [`arthur coordinator stop: project now ${none}`] });
	// `--parts` is `context`'s alone: `stop` takes it as a project's name, never drops it and stops the coordinator.
	assert.deepEqual(await command(fake, "coordinator", ["stop", "--parts"], lines), { code: 1, out: [], err: [`arthur coordinator stop: project --parts ${none}`] });
	assert.deepEqual(await command(fake, "attach", ["now", "later"], lines), { code: 2, out: [], err: ["usage: arthur attach [<project>[/<agent>]]"] });
	for (const args of [[], ["start"], ["stop", "now", "later"], ["stop", "now", "--parts"], ["context", "now", "later"]])
		assert.deepEqual(await command(fake, "coordinator", args, lines), { code: 2, out: [], err: ["usage: arthur coordinator stop [<project>[/<agent>]] | context [<project>[/<agent>]] [--parts]"] });
});

// AR0517: tmux makes its socket 0660, so whoever enters its folder in the socket's group reaches the coordinator.
test("a socket path in a folder the group or others may enter refuses the coordinator's start, the folder left as it is and tmux never asked; a missing folder and a name never", async (t) => {
	const said: string[] = [];
	for (const method of ["log", "error"] as const) t.mock.method(console, method, (text: string) => void said.push(text));
	// The fake agent first on PATH, and beside it a tmux that runs nothing: it notes which omp its new-session would start
	// and on which socket, then fails, so no host's agent or tmux server is ever reached.
	const agent = fakeAgent({ steps: [] });
	const asked = join(dirname(agent), "new-session");
	writeFileSync(join(dirname(agent), "tmux"), `#!/bin/sh\nfor arg; do [ "$arg" = new-session ] && echo "$(command -v omp) $1 $2" >> '${asked}'; done\necho "stub tmux: no server" >&2\nexit 1\n`, { mode: 0o755 });
	process.env.PATH = `${dirname(agent)}${delimiter}${PATH}`;
	t.after(() => void (process.env.PATH = PATH));
	const folder = join(temporaryFolder(), "sockets");
	const socket = join(folder, "tmux.sock");
	mkdirSync(folder);
	const start = async (socket: string) => {
		const supervisor = supervise(coordinatorOptions({ coordinator: { tmux: { session: "coord", socket }, exitWaitSeconds: 1, restartDelaySeconds: 1 } }), temporaryFolder(), "omp");
		await until("the start's first line", () => said.length > 0);
		await supervisor.stop();
		return said.splice(0);
	};
	const failed = "orchestration: coordinator start failed: tmux new-session: stub tmux: no server; trying again in 1 s";
	for (const mode of [0o750, 0o711, 0o705, 0o703]) {
		chmodSync(folder, mode);
		const line = `orchestration: coordinator start refused: the tmux socket's folder ${folder} is open to other users (mode ${mode.toString(8)}); chmod 700 ${folder}, or give coordinator.tmux.socket a name without a /; trying again in 1 s`;
		assert.deepEqual([await start(socket), (statSync(folder).mode & 0o777).toString(8), existsSync(asked)], [[line], mode.toString(8), false]);
	}
	// A folder that is not there is not refused: tmux's own failure says so, and nothing makes the folder.
	const missing = join(temporaryFolder(), "missing");
	assert.deepEqual([await start(join(missing, "tmux.sock")), existsSync(missing)], [[failed], false]);
	// A name's socket is in tmux's own folder, whatever folder arthur run runs in.
	const [before, name] = [process.cwd(), `arthur-test-${process.pid}`];
	process.chdir(folder);
	t.after(() => process.chdir(before));
	assert.deepEqual(await start(name), [failed]);
	assert.deepEqual(readFileSync(asked, "utf8").split("\n"), [`${agent} -S ${join(missing, "tmux.sock")}`, `${agent} -L ${name}`, ""], "each new-session would start the fake agent");
});

// tmux's split of its command arguments into commands (tmux 3.4's cmd-parse.y, cmd_parse_from_arguments): a trailing `;` ends
// a command, a trailing `\;` is a `;`, any other `;` is the argument's own.
function commands(args: readonly string[]): string[][] {
	const all: string[][] = [[]];
	for (const arg of args) {
		const last = all.at(-1) as string[];
		if (!arg.endsWith(";")) last.push(arg);
		else if (arg.endsWith("\\;")) last.push(`${arg.slice(0, -2)};`);
		else {
			if (arg !== ";") last.push(arg.slice(0, -1));
			all.push([]);
		}
	}
	return all.filter((command) => command.length > 0);
}

// AR0489: tmux takes an argument's trailing `;` for a command separator, so a value ending in one would end the command.
test("a config or environment value ending in ; reaches tmux as one argument of its command, as given, never the end of one", async (t) => {
	const said: string[] = [];
	for (const method of ["log", "error"] as const) t.mock.method(console, method, (text: string) => void said.push(text));
	// A tmux that runs nothing: it notes each call's arguments; its server's global environment holds two names ending in `;`, one
	// arthur run lacks and one it holds with another value; its new-session fails, so no agent or tmux server is ever reached.
	const bin = temporaryFolder();
	const calls = join(bin, "calls.jsonl");
	const stub = [
		`#!${process.execPath}`,
		"const args = process.argv.slice(2);",
		`require("node:fs").appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + "\\n");`,
		`if (args.includes("show-environment")) process.stdout.write("ARTHUR_TEST_STRAY;=1\\nARTHUR_TEST_GIVEN;=theirs\\n");`,
		`else if (args.includes("new-session")) (process.stderr.write("stub tmux: no server\\n"), (process.exitCode = 1));`,
	];
	writeFileSync(join(bin, "tmux"), `${stub.join("\n")}\n`, { mode: 0o755 });
	process.env.PATH = `${bin}${delimiter}${PATH}`;
	process.env["ARTHUR_TEST_GIVEN;"] = "ours";
	const before = process.cwd();
	t.after(() => {
		process.env.PATH = PATH;
		delete process.env["ARTHUR_TEST_GIVEN;"];
		process.chdir(before);
	});
	const folder = temporaryFolder();
	const extension = { file: join(folder, "extension.ts"), env: { ARTHUR_TEST_VALUE: "v;" } };
	const context = `ARTHUR_ORCHESTRATION_CONTEXT=${JSON.stringify([process.execPath, CLI, "coordinator", "context"])}`;
	// The model of the finding; a value already ending in `\;`; a lone `;`; a `;` inside a value, which tmux leaves as it is.
	for (const [model, quick] of [["x;", "y\\;"], [";", "a;b"]] as const) {
		// arthur run in a folder whose name ends in `;`, the new-session's -c.
		const work = join(temporaryFolder(), "work;");
		mkdirSync(work);
		process.chdir(work);
		rmSync(calls, { force: true });
		const options = { coordinator: { model, thinking: "high", tmux: { session: "coord", socket: `arthur-test-${process.pid}` }, exitWaitSeconds: 1, restartDelaySeconds: 1 }, roles: { quick: { model: quick } } };
		const supervisor = supervise(coordinatorOptions(options), folder, "omp", [extension]);
		await until("the start's failure", () => said.length > 0);
		await supervisor.stop();
		assert.deepEqual(said.splice(0), ["orchestration: coordinator start failed: tmux new-session: stub tmux: no server; trying again in 1 s"]);
		// Each call as tmux runs it, its socket's -L and name left out.
		const asked = readFileSync(calls, "utf8").split("\n").slice(0, -1).map((line) => commands(JSON.parse(line).slice(2)));
		const own = [["set-environment", "-g", "-u", "ARTHUR_TEST_STRAY;"], ["set-option", "-g", "update-environment[0]", "ARTHUR_TEST_GIVEN;"]];
		assert.deepEqual(asked.find((call) => call[0]?.[0] === "set-environment"), own, "the server's names, each one argument");
		const env = ["-e", `ARTHUR_ORCHESTRATION_FOLDER=${folder}`, "-e", context, "-e", "ARTHUR_TEST_VALUE=v;"];
		const agent = ["omp", "--continue", "--auto-approve", "--model", model, "--thinking", "high", "--smol", quick, "--session-dir", join(folder, "sessions"), "-e", ENV_GUARD, "-e", INBOX, "-e", CONTEXT, "-e", extension.file];
		assert.deepEqual(asked.find((call) => call[0]?.[0] === "new-session"), [["new-session", "-d", "-P", "-F", "#{pane_pid}", "-s", "coord", "-c", process.cwd(), ...env, ...agent]]);
	}
});

test("a model ending in ; starts the coordinator on a real tmux with that model and the variables, as given", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	const extension = join(temporaryFolder(), "session-extension.ts");
	writeFileSync(extension, "export default () => {};\n");
	const { fake, plugin, socket, starts } = await load(t, agent, { model: "x;" }, undefined, { quick: { model: "y\\;" } });
	fake.provide("coordinator.extension", () => ({ file: extension, env: { ARTHUR_TEST_VALUE: "v;" } }));
	await plugin.start?.();
	await until("the coordinator's start", () => starts().length === 1);
	assert.deepEqual(starts()[0]?.args, ["--continue", "--auto-approve", "--model", "x;", "--smol", "y\\;", "--session-dir", join(fake.host.folder, "sessions"), "-e", ENV_GUARD, "-e", INBOX, "-e", CONTEXT, "-e", extension]);
	assert.equal(tmux(socket, "show-environment", "-t", "=coord", "ARTHUR_TEST_VALUE").stdout.trim(), "ARTHUR_TEST_VALUE=v;");
});

test("arthur coordinator stop is refused while a job runs, naming it, and the coordinator goes on", { skip: NO_UNIX_SOCKET }, async (t) => {
	const root = temporaryFolder();
	const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.com", ...args], { cwd: root });
	git("init", "--quiet", "--initial-branch=main");
	writeFileSync(join(root, "README.md"), "# demo\n");
	git("add", "--all");
	git("commit", "--quiet", "-m", "first");
	const { agent, release } = waiting();
	t.after(release);
	const { fake, plugin, socket, out, err, starts } = await load(t, agent, {}, root);
	await plugin.start?.();
	await until("the coordinator's start", () => starts().length === 1);
	const job = await fake.host.jobs.spawn({ task: "Wait." });
	await until("the job in its run", () => fake.host.jobs.running().includes(job.id));
	assert.deepEqual(await command(fake, "coordinator", ["stop"], { out, err }), {
		code: 1,
		out: [],
		err: [`arthur coordinator stop: refused: 1 job running: ${job.id}; the coordinator directs them; stop them first (arthur stop <id>, or arthur stopall)`],
	});
	assert.equal(tmux(socket, "has-session", "-t", "=coord").status, 0, "the coordinator still runs");
	assert.equal(existsSync(join(fake.host.folder, "stopped")), false);
	release();
	await until("the job's end", () => fake.host.jobs.running().length === 0);
	assert.equal((await command(fake, "coordinator", ["stop"], { out, err })).code, 0);
});

test("a coordinator tool call naming a secrets file is refused with the env guard's line", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting([{ tool: "bash", args: { command: "cat .env" }, output: "SECRET=1" }]);
	t.after(release);
	const { plugin, socket, starts } = await load(t, agent);
	await plugin.start?.();
	await until("the start", () => starts().length === 1);
	const refusal =
		"arthur: refused: this call names the secrets file .env, whose values no tool call may read; set one key with sed -i 's/^KEY=.*/KEY=value/' <file>, or ask the human";
	const shown = () => tmux(socket, "capture-pane", "-p", "-J", "-S", "-", "-t", "=coord:").stdout;
	await until("the tool call's end in the pane", () => shown().includes('"type":"tool_execution_end"'));
	const end = JSON.parse(shown().split("\n").find((line) => line.includes('"type":"tool_execution_end"')) ?? "{}");
	assert.deepEqual([end.result?.content?.[0]?.text, end.isError], [refusal, true]);
});

test("arthur attach puts the terminal in the coordinator's session until it detaches", { skip: NO_UNIX_SOCKET }, async (t) => {
	const folder = temporaryFolder();
	const socket = join(folder, "tmux.sock");
	t.after(() => tmux(socket, "kill-server"));
	tmux(socket, "new-session", "-d", "-s", "coord", "sleep", "60");
	const plugin = fileURLToPath(new URL("../src/orchestration.ts", import.meta.url));
	mkdirSync(join(folder, "project"));
	writeFileSync(join(folder, "project", "arthur.config.ts"), `import { orchestration } from ${JSON.stringify(plugin)};\nexport default { plugins: [orchestration({ coordinator: { tmux: { session: "coord", socket: ${JSON.stringify(socket)} } } })] };\n`);
	// `script` gives the CLI a terminal, as a human's shell would.
	const attached = spawn("script", ["-qec", `${process.execPath} ${CLI} attach`, "/dev/null"], { cwd: join(folder, "project"), stdio: "ignore", env: { ...process.env, TERM: "xterm-256color" } });
	const exited = new Promise<number | null>((resolve) => attached.once("exit", resolve));
	await until("a client in the session", () => tmux(socket, "list-clients", "-t", "=coord").stdout.trim() !== "");
	tmux(socket, "detach-client", "-s", "=coord");
	assert.equal(await exited, 0);
	assert.equal(tmux(socket, "has-session", "-t", "=coord").status, 0, "the session goes on after the detach");
});

// AR0296: a coordinator test's end leaves no tmux server and no fake agent running after npm test, also when it failed.
test("a test's end stops its supervisor before it kills the tmux server, and kills that server also when the stop failed", { skip: NO_UNIX_SOCKET }, async (t) => {
	const { agent, release } = waiting();
	t.after(release);
	process.env.PATH = `${dirname(agent)}${delimiter}${PATH}`;
	t.after(() => void (process.env.PATH = PATH));
	t.mock.method(console, "log", () => {});
	const socket = join(temporaryFolder(), "tmux.sock");
	// The hook endCoordinator registers, run as the test's end runs it.
	const end = (supervisor: { stop(): Promise<void> }) => {
		const hooks: (() => Promise<void>)[] = [];
		endCoordinator({ after: (hook) => void hooks.push(hook) }, socket, supervisor);
		return hooks[0]?.() ?? assert.fail("no hook registered");
	};
	const supervisor = supervise(coordinatorOptions({ coordinator: { tmux: { session: "coord", socket }, exitWaitSeconds: 1, restartDelaySeconds: 1 } }), temporaryFolder(), "omp");
	// This test's own end, should a check below fail.
	t.after(async () => {
		await supervisor.stop();
		tmux(socket, "kill-server");
	});
	await until("the start", () => starts(agent).length === 1);
	const pid = String(starts(agent)[0]?.pid);
	await end(supervisor);
	// Past restartDelaySeconds and a poll: a supervisor still running would have started the session again.
	await sleep(2500);
	assert.notEqual(tmux(socket, "has-session", "-t", "=coord").status, 0, "the supervisor was stopped: nothing started the session again");
	await until("the agent's exit", () => spawnSync("kill", ["-0", pid]).status !== 0);
	// A stop that fails, its session still there: the server is killed all the same, and the failure is the test's.
	assert.equal(tmux(socket, "new-session", "-d", "-s", "coord", "sleep", "60").status, 0);
	await assert.rejects(end({ stop: () => Promise.reject(new Error("stop timed out")) }), { message: "stop timed out" });
	assert.notEqual(tmux(socket, "list-sessions").status, 0, "no tmux server on the socket");
});

test("doctor: tmux, critical, the plugin's own, without its setup: ok where tmux -V runs; missing, with its fix, where it is not on PATH or fails", async (t) => {
	const { fake } = await load(t, fakeAgent({ steps: [] }));
	assert.deepEqual(fake.collect("doctor"), [], "its setup provides none, so arthur doctor lists tmux once");
	// Its doctor reads neither its options nor the core's.
	const [tmuxNeeded, ...more] = (await orchestration().doctor?.({}, {} as LoadedConfig["core"])) ?? [];
	assert.ok(tmuxNeeded);
	assert.deepEqual([tmuxNeeded.name, await tmuxNeeded.check(), tmuxNeeded.costs, tmuxNeeded.fix, tmuxNeeded.critical, more], ["tmux", "ok", "no coordinator", "sudo apt-get install -y tmux (docs/setup.md, step 2)", true, []]);
	const bin = temporaryFolder();
	process.env.PATH = bin;
	assert.equal(await tmuxNeeded.check(), "missing: tmux not found on PATH");
	writeFileSync(join(bin, "tmux"), "#!/bin/sh\necho 'tmux: need UTF-8 locale (LC_CTYPE) but have ANSI_X3.4-1968' >&2\nexit 1\n", { mode: 0o755 });
	assert.equal(await tmuxNeeded.check(), "missing: tmux -V: tmux: need UTF-8 locale (LC_CTYPE) but have ANSI_X3.4-1968");
});
