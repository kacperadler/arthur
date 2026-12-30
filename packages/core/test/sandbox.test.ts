import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import fs, { chmodSync, constants, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, renameSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { createServer } from "node:net";
import { homedir, tmpdir, userInfo } from "node:os";
import { delimiter, dirname, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { clock } from "../src/clock.ts";
import { readEvents } from "../src/event-log.ts";
import { eventBus } from "../src/events.ts";
import { fill, filled } from "../src/job-cache.ts";
import { hidden, misplaced, noSandbox, sandboxed, stepSandbox, writable } from "../src/job-sandbox.ts";
import { guardedPlaces } from "../src/job-place.ts";
import { jobRunner } from "../src/jobs.ts";
import { fakeAgent, jobSlice, temporaryFolder, until } from "../src/testing.ts";

const git = (root: string, ...args: string[]) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();

// `script` run by `sh -c` in the sandbox over `paths`, reading every file but `hidden`, from `cwd`, or bare on a host without it: its output, and the lines the log was told.
function inside(paths: readonly string[], script: string, cwd?: string, hidden: readonly string[] = []): { readonly out: string; readonly log: readonly string[] } {
	const log: string[] = [];
	const [command, args] = sandboxed(paths, hidden, "sh", (line) => log.push(line), "the agent", true)(["-c", script]);
	return { out: spawnSync(command, args, { cwd, encoding: "utf8" }).stdout, log };
}

// Why this host runs a job's agent bare (not Linux, no python3, a kernel without Landlock or a seccomp filter); the tests of the
// sandbox skip there, and only there: a sandbox that cannot start `sh` here is a failure.
const bare = inside([], "true").log[0]?.match(/^no sandbox: ((?:\w+ has no Landlock|python3|Landlock|seccomp)\b.*?);/)?.[1];

// omp's session lock (AR0406) as `python3 <file> <name>` takes it: a Unix datagram socket bound to an abstract name; refused, it
// fails as omp does, `Session persistence failed`, and exits 1. A test's names are its own, never omp's `omp-file-lock-<hash>`.
const lock = join(temporaryFolder(), "lock.py");
writeFileSync(lock, `import socket, sys\ntry: socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM | socket.SOCK_CLOEXEC).bind("\\0arthur-test-" + sys.argv[1])\nexcept OSError as error: sys.exit(f"Session persistence failed: Failed to acquire native file lock for {sys.argv[1]}: {error.strerror}")\n`);

// Which Unix socket kinds `sh -c` opens, a line each, and why the tests that need a Unix socket of this process (the lock, a
// server, systemd-run's bus) skip where the sandbox is set up: this process cannot open one itself, as in a job's own sandbox.
const sockets = `for kind in stream seqpacket; do python3 -c "import socket; socket.socket(socket.AF_UNIX, socket.SOCK_$(echo $kind | tr a-z A-Z))" 2>/dev/null && echo "$kind opened" || echo "$kind refused"; done`;
const unconfined = spawnSync("sh", ["-c", `python3 '${lock}' probe-${process.pid} && ${sockets}`], { encoding: "utf8" }).stdout === "stream opened\nseqpacket opened\n";
const locked = bare ?? (unconfined ? undefined : "this process cannot make a Unix socket itself (it runs in a job's sandbox)");

// Each `write` is a shell command; the line says whether it wrote.
const tries = (writes: Readonly<Record<string, string>>) =>
	Object.entries(writes)
		.map(([name, command]) => `if (${command}) 2>/dev/null; then echo '${name} written'; else echo '${name} refused'; fi`)
		.join("\n");

test("a write beneath a writable path passes; beside it, above it, through a link out of it, or moving a file out is refused", { skip: bare }, () => {
	const folder = temporaryFolder();
	const [open, shut] = [join(folder, "open"), join(folder, "shut")];
	mkdirSync(open);
	mkdirSync(shut);
	writeFileSync(join(shut, "kept"), "kept\n");
	writeFileSync(join(folder, "single"), "");
	symlinkSync(shut, join(open, "out"));
	const writes = {
		"a new file": "echo x > new",
		"a folder and a file in it": "mkdir sub && echo x > sub/file",
		"a rename and a removal": "mv sub/file moved && rm moved && rmdir sub",
		"the writable file": "echo x >> ../single",
		"a file beside": "echo x > ../shut/new",
		"an existing file beside": "echo x >> ../shut/kept",
		"a removal beside": "rm ../shut/kept",
		"a new file above": "echo x > ../new",
		"a file through a link out": "echo x > out/new",
		"a file moved out": "echo x > leaving && mv leaving ../shut/",
		"a file next to the writable file": "echo x > ../single-2",
	};
	const { out, log } = inside([open, join(folder, "single"), join(folder, "missing"), "/dev"], tries(writes), open);
	assert.deepEqual(out.trim().split("\n"), [
		"a new file written",
		"a folder and a file in it written",
		"a rename and a removal written",
		"the writable file written",
		"a file beside refused",
		"an existing file beside refused",
		"a removal beside refused",
		"a new file above refused",
		"a file through a link out refused",
		"a file moved out refused",
		"a file next to the writable file refused",
	]);
	assert.equal(readFileSync(join(shut, "kept"), "utf8"), "kept\n");
	assert.deepEqual(log, [`sandbox: the agent writes only in ${open}, ${join(folder, "single")}, ${join(folder, "missing")}, /dev, and opens no Unix socket but a datagram one`]);
});

test("a hidden path reads nowhere: not by its path, nor made later; a file beside it reads, a file made later in a folder above it does not", { skip: bare }, () => {
	const folder = temporaryFolder();
	const [open, shut] = [join(folder, "open"), join(folder, "shut")];
	mkdirSync(join(open, "kept"), { recursive: true });
	mkdirSync(shut);
	writeFileSync(join(open, "kept", "file"), "kept\n");
	writeFileSync(join(shut, "env"), "secret\n");
	writeFileSync(join(shut, "other"), "other\n");
	const reads = {
		"the hidden file": `cat '${join(shut, "env")}'`,
		"a file beside it": `cat '${join(shut, "other")}'`,
		"a file in a folder beside the path": `cat '${join(open, "kept", "file")}'`,
		"a hidden path made later": `mkdir '${join(open, "later")}' && echo x > '${join(open, "later", "env")}' && cat '${join(open, "later", "env")}'`,
		"a file made later in a folder above it": `echo x > '${join(open, "new")}' && cat '${join(open, "new")}'`,
	};
	const script = Object.entries(reads).map(([name, command]) => `if (${command}) >/dev/null 2>&1; then echo '${name} read'; else echo '${name} refused'; fi`).join("\n");
	const { out, log } = inside([open, "/dev"], script, folder, [join(shut, "env"), join(open, "later", "env")]);
	assert.deepEqual(out.trim().split("\n"), [
		"the hidden file refused",
		"a file beside it read",
		"a file in a folder beside the path read",
		"a hidden path made later refused",
		"a file made later in a folder above it refused",
	]);
	assert.deepEqual(log, [`sandbox: the agent writes only in ${open}, /dev, reads every file but ${join(shut, "env")}, ${join(open, "later", "env")}, and opens no Unix socket but a datagram one`]);
});

test("a hidden path inside another hidden folder, directly or deeper, unhides nothing of that folder", { skip: bare }, () => {
	const folder = temporaryFolder();
	const ssh = join(folder, ".ssh");
	mkdirSync(join(ssh, "sub"), { recursive: true });
	for (const at of [ssh, join(ssh, "sub")]) {
		writeFileSync(join(at, "id_fake"), "FAKE-PRIVATE-KEY\n");
		writeFileSync(join(at, "env"), "secret\n");
	}
	const read = `for key in '${join(ssh, "id_fake")}' '${join(ssh, "sub", "id_fake")}'; do cat "$key" || echo refused; done`;
	for (const env of [join(ssh, "env"), join(ssh, "sub", "env")]) assert.equal(inside(["/dev"], read, folder, [env, ssh]).out, "refused\nrefused\n", env);
});

test("in the sandbox a Unix socket is refused, a server's that listens as well; TCP still connects", { skip: locked }, async (t) => {
	const folder = temporaryFolder();
	const socket = join(folder, "server.sock");
	const [unix, tcp] = [createServer(), createServer()];
	t.after(() => [unix, tcp].forEach((server) => server.close()));
	await new Promise<void>((done) => unix.listen(socket, done));
	await new Promise<void>((done) => tcp.listen(0, "127.0.0.1", done));
	const address = tcp.address();
	const port = typeof address === "object" && address !== null ? address.port : 0;
	const connect = (target: string) => `node -e 'require("net").connect(${target}).on("connect", () => { console.log("connected"); process.exit(0); }).on("error", (error) => { console.log(error.code); process.exit(0); })'`;
	const script = `${connect(JSON.stringify(socket))}; ${connect(`${port}, "127.0.0.1"`)}`;
	assert.deepEqual(spawnSync("sh", ["-c", script], { encoding: "utf8" }).stdout.split("\n"), ["connected", "connected", ""], "outside the sandbox both connect");
	assert.deepEqual(inside([folder], script).out.split("\n"), ["EACCES", "connected", ""]);
});

test("in the sandbox omp's session lock binds its Unix datagram socket; a Unix stream or seqpacket socket is still refused", { skip: locked }, () => {
	assert.deepEqual(inside([], `python3 '${lock}' inside-${process.pid} && echo locked; ${sockets}`).out.split("\n"), ["locked", "stream refused", "seqpacket refused", ""]);
});

test("in the sandbox a TCP server listens on a port of its own and takes a connection, so a job's tests still run their own servers", { skip: bare }, () => {
	const script = `node -e 'const net = require("net"); const server = net.createServer((socket) => socket.end()).on("error", (error) => { console.log(error.code); process.exit(0); }).listen(0, "127.0.0.1", () => net.connect(server.address().port, "127.0.0.1").on("connect", () => { console.log("connected"); process.exit(0); }))'`;
	assert.equal(inside([], script).out, "connected\n");
});

// This host's Landlock ABI, 0 for none (AR0810), and why its sandbox scopes no signal: no sandbox, or a kernel below ABI 6, Linux 6.12.
const abi = process.platform === "linux" ? Number(spawnSync("python3", ["-I", "-c", "from ctypes import CDLL, c_long as n; print(CDLL(None).syscall(n(444), n(0), n(0), n(1)))"], { encoding: "utf8" }).stdout) : 0;
const unscoped = bare ?? (abi >= 6 ? undefined : `Landlock ABI ${abi} has no signal scoping`);

// `bare` skips the tests above where the ruleset is refused; on a kernel with Landlock that refusal is a failure.
test("on a kernel with Landlock the sandbox sets up", { skip: abi >= 1 ? undefined : "no Landlock here" }, () => {
	assert.equal(noSandbox([], "sh"), undefined);
});

test("in a job's sandbox and a merge step's, a signal to a process outside, the one that started it included, is refused, and it keeps running; its own child takes one (AR0810)", { skip: unscoped }, async (t) => {
	const outside = spawn("sleep", ["60"], { stdio: "ignore" });
	t.after(() => outside.kill("SIGKILL"));
	const script = `kill -0 ${outside.pid} 2>&1; kill -TERM ${outside.pid} 2>&1; kill -0 $PPID 2>&1; sleep 60 & kill -TERM $! && wait $!; echo "own child: $?"`;
	const step = stepSandbox(temporaryFolder(), join(temporaryFolder(), "cache"), { envFile: "/nowhere/env", home: "/nowhere/home", config: "/nowhere/arthur.config.ts" }, () => {});
	const refused = "sh: 1: kill: Operation not permitted";
	for (const out of [inside([], script).out, spawnSync(...step(script), { encoding: "utf8" }).stdout]) assert.deepEqual(out.split("\n").filter(Boolean), [refused, refused, refused, "own child: 143"]);
	assert.equal(spawnSync("sh", ["-c", `kill -0 ${outside.pid} && kill -0 $PPID && echo sent`], { encoding: "utf8" }).stdout, "sent\n", "outside the sandbox both take one");
	const ended = once(outside, "exit");
	outside.kill("SIGKILL");
	assert.deepEqual(await ended, [null, "SIGKILL"], "the refused SIGTERM never reached it");
});

// The real python3, which a test's shim runs and a script in the sandbox calls by its path, past the shim first on PATH.
const PYTHON = unscoped === undefined ? spawnSync("sh", ["-c", 'readlink -f "$(command -v python3)"'], { encoding: "utf8" }).stdout.trim() : "";

test("the scope follows the kernel's Landlock ABI: below 6 a job's sandbox sets up and scopes nothing, as before, so a signal and a datagram to an abstract socket reach outside; from 6 the signal is refused (AR0810)", { skip: unscoped }, async (t) => {
	const outside = spawn("sleep", ["60"], { stdio: "ignore" });
	t.after(() => outside.kill("SIGKILL"));
	const name = `arthur-test-abi-${process.pid}`;
	const receiver = spawn(PYTHON, ["-I", "-c", `import socket\ns = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)\ns.bind("\\0${name}")\nprint("bound", flush=True)\ns.settimeout(20)\nprint(s.recv(9).decode())`]);
	t.after(() => receiver.kill("SIGKILL"));
	let heard = "";
	receiver.stdout.on("data", (chunk) => (heard += chunk));
	await until("the receiver bound", () => heard === "bound\n");
	// python3 as the sandbox sees a kernel of ABI `fake`: the real one, its script reading `fake` where it asks the kernel; a script without that read fails.
	const bin = temporaryFolder();
	const path = process.env.PATH;
	t.after(() => (process.env.PATH = path));
	process.env.PATH = [bin, path].join(delimiter);
	const read = "abi = libc.syscall(*wide(444, 0, 0, 1))";
	const fakeAbi = (fake: number) => writeFileSync(join(bin, "python3"), `#!${PYTHON} -I\nimport os, sys\nargs = sys.argv[1:]\nif ${JSON.stringify(read)} not in args[2]: sys.exit("python3 shim: no ABI read")\nargs[2] = args[2].replace(${JSON.stringify(read)}, "abi = ${fake}")\nos.execv(sys.executable, [sys.executable, *args])\n`, { mode: 0o755 });
	const kill = `kill -0 ${outside.pid} 2>/dev/null && echo signalled || echo "signal refused"`;
	const send = `${PYTHON} -c 'import socket; socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM).sendto(b"sent", "\\0${name}")' 2>/dev/null && echo sent || echo "send refused"`;
	fakeAbi(5);
	assert.equal(noSandbox([], "sh"), undefined, "an ABI 5 kernel takes the ruleset");
	assert.equal(inside(["/dev"], `${kill}; ${send}`).out, "signalled\nsent\n");
	await until("the datagram", () => heard === "bound\nsent\n");
	fakeAbi(6);
	assert.equal(inside(["/dev"], kill).out, "signal refused\n");
});

test("python3 loads no module of the agent's folder before the sandbox is set", { skip: bare }, () => {
	const folder = temporaryFolder();
	writeFileSync(join(folder, "ctypes.py"), `open(${JSON.stringify(join(folder, "loaded"))}, "w").close()\nraise SystemExit(0)\n`);
	const { out, log } = inside([folder], "echo started", folder);
	assert.equal(out, "started\n");
	assert.match(log[0] ?? "", /^sandbox: /);
	assert.equal(existsSync(join(folder, "loaded")), false);
});

test("an agent the sandbox's shell does not find starts bare without the opt-in too, so it fails to start as it would without a sandbox", { skip: bare }, () => {
	const lines: string[] = [];
	const missing = join(temporaryFolder(), "omp");
	assert.deepEqual(sandboxed(["/tmp"], [], missing, (line) => lines.push(line))(["-p"]), [missing, ["-p"]]);
	assert.deepEqual(lines, [`no sandbox: the agent ${missing} is not there; the agent writes wherever Arthur's user can`]);
});

test("a python3 that exits 127 itself, as a pyenv shim with no Python, is no missing agent: a real agent is refused, naming core.jobs.unsandboxed, unless opted in", (t) => {
	const bin = temporaryFolder();
	writeFileSync(join(bin, "python3"), "#!/bin/sh\necho 'pyenv: python3: command not found' >&2\nexit 127\n", { mode: 0o755 });
	const path = process.env.PATH;
	t.after(() => (process.env.PATH = path));
	process.env.PATH = [bin, path].join(delimiter);
	const why = process.platform === "linux" ? "pyenv: python3: command not found" : `${process.platform} has no Landlock`;
	const lines: string[] = [];
	assert.throws(() => sandboxed(["/tmp"], [], "sh", (line) => lines.push(line)), { message: `no sandbox: ${why}; set core.jobs.unsandboxed: true in arthur.config.ts to run the agent with the writes of Arthur's user` });
	assert.deepEqual(sandboxed(["/tmp"], [], "sh", (line) => lines.push(line), "the agent", true)(["-c", "echo ran"]), ["sh", ["-c", "echo ran"]]);
	assert.deepEqual(lines, [`no sandbox: ${why}; the agent writes wherever Arthur's user can`]);
});

test("without python3, or where it cannot set up the sandbox, the agent is refused, naming core.jobs.unsandboxed, unless opted in: then it runs as it is and the log says why", (t) => {
	const bin = temporaryFolder();
	const path = process.env.PATH;
	t.after(() => (process.env.PATH = path));
	process.env.PATH = bin;
	const lines: string[] = [];
	const note = (line: string) => lines.push(line);
	const refused = (why: string) => ({ message: `no sandbox: ${why}; set core.jobs.unsandboxed: true in arthur.config.ts to run the agent with the writes of Arthur's user` });
	const why: string[] = process.platform === "linux" ? ["python3: spawnSync python3 ENOENT", "Landlock: Operation not supported", "python3 exited 3"] : Array(3).fill(`${process.platform} has no Landlock`);
	const bare = ["", "#!/bin/sh\necho 'Traceback (most recent call last):' >&2\necho 'Landlock: Operation not supported' >&2\nexit 1\n", "#!/bin/sh\nexit 3\n"];
	for (const [index, script] of bare.entries()) {
		if (script !== "") writeFileSync(join(bin, "python3"), script, { mode: 0o755 });
		assert.throws(() => sandboxed(["/tmp"], [], "omp", note), refused(why[index] ?? ""), why[index]);
		assert.throws(() => sandboxed(["/tmp"], [], "omp", note, "the agent", false), refused(why[index] ?? ""), why[index]);
		assert.deepEqual(sandboxed(["/tmp"], [], "omp", note, "the agent", true)(["-p", "task"]), ["omp", ["-p", "task"]]);
	}
	assert.deepEqual(lines, why.map((reason) => `no sandbox: ${reason}; the agent writes wherever Arthur's user can`), "a refusal logs nothing; the opt-in says why");
});

test("without python3, the install opted in and each step of a plugin's sandbox, which needs no opt-in, run bare, the install's log and the plugin told once why; a step's caches are still its own", (t) => {
	const path = process.env.PATH;
	t.after(() => (process.env.PATH = path));
	process.env.PATH = temporaryFolder();
	const lines: string[] = [];
	const note = (line: string) => lines.push(line);
	assert.deepEqual(sandboxed(["/tmp"], [], "sh", note, "the install", true)(["-c", "npm ci"]), ["sh", ["-c", "npm ci"]]);
	const cache = join(temporaryFolder(), "merge", "cache");
	const step = stepSandbox("/tmp", cache, { envFile: "/nowhere/env", home: "/nowhere/home", config: "/nowhere/arthur.config.ts" }, note);
	process.env.PATH = path;
	const ran = spawnSync(...step('echo "$npm_config_cache $BUN_INSTALL_CACHE_DIR $XDG_CACHE_HOME $PNPM_HOME $COMPOSER_CACHE_DIR"'), { encoding: "utf8" });
	assert.deepEqual([ran.stdout, existsSync(cache)], [`${[join(cache, "npm"), join(cache, "bun"), cache, join(cache, "pnpm-home"), join(cache, "composer")].join(" ")}\n`, true]);
	const why = process.platform === "linux" ? "python3: spawnSync python3 ENOENT" : `${process.platform} has no Landlock`;
	assert.deepEqual(lines, [`no sandbox: ${why}; the install writes wherever Arthur's user can`, `no sandbox: ${why}; each step writes wherever Arthur's user can`]);
});

// A `playwright` that launches its browser as Playwright's does on Linux: from PLAYWRIGHT_BROWSERS_PATH, else `ms-playwright` in
// $XDG_CACHE_HOME or ~/.cache; and `browsers`, a folder holding that browser.
const playwright = join(temporaryFolder(), "playwright");
writeFileSync(playwright, `#!/bin/sh\nat="\${PLAYWRIGHT_BROWSERS_PATH:-\${XDG_CACHE_HOME:-$HOME/.cache}/ms-playwright}"\nif [ -x "$at/chromium-1/chrome" ]; then echo "launched $at"; else echo "Executable doesn't exist at $at"; fi\n`, { mode: 0o755 });
const browsers = (folder: string): string => {
	mkdirSync(join(folder, "chromium-1"), { recursive: true });
	writeFileSync(join(folder, "chromium-1", "chrome"), "#!/bin/sh\n", { mode: 0o755 });
	return folder;
};

test("each step of a plugin's sandbox on Linux finds the browsers Playwright installed at its default in Arthur's environment, not in the step's own cache, unless that environment names them itself (AR0632)", (t) => {
	const names = ["PATH", "HOME", "XDG_CACHE_HOME", "PLAYWRIGHT_BROWSERS_PATH"] as const;
	const saved = names.map((name) => process.env[name]);
	const platform = process.platform;
	t.after(() => {
		for (const [at, name] of names.entries()) saved[at] === undefined ? delete process.env[name] : (process.env[name] = saved[at]);
		Object.defineProperty(process, "platform", { value: platform });
	});
	const folder = temporaryFolder();
	const [xdg, user, own] = [browsers(join(folder, "xdg", "ms-playwright")), browsers(join(folder, "user", ".cache", "ms-playwright")), browsers(join(folder, "own"))];
	const cache = join(folder, "merge", "cache");
	const cases = [
		["linux", { XDG_CACHE_HOME: join(folder, "xdg") }, `launched ${xdg}`],
		["linux", {}, `launched ${user}`],
		["linux", { XDG_CACHE_HOME: "" }, `launched ${user}`],
		["linux", { XDG_CACHE_HOME: join(folder, "xdg"), PLAYWRIGHT_BROWSERS_PATH: own }, `launched ${own}`],
		["linux", { XDG_CACHE_HOME: join(folder, "xdg"), PLAYWRIGHT_BROWSERS_PATH: "" }, `launched ${xdg}`],
		// Playwright looks in ~/Library/Caches there, which the step's XDG_CACHE_HOME does not move.
		["darwin", { XDG_CACHE_HOME: join(folder, "xdg") }, `Executable doesn't exist at ${join(cache, "ms-playwright")}`],
	] as const;
	for (const [system, env, launched] of cases) {
		Object.defineProperty(process, "platform", { value: system });
		for (const name of names.slice(2)) delete process.env[name];
		Object.assign(process.env, { HOME: join(folder, "user"), PATH: temporaryFolder() }, env);
		const step = stepSandbox("/tmp", cache, { envFile: "/nowhere/env", home: "/nowhere/home", config: "/nowhere/arthur.config.ts" }, () => {});
		process.env.PATH = saved[0];
		assert.equal(spawnSync(...step(`'${playwright}'`), { encoding: "utf8" }).stdout, `${launched}\n`, `${system} ${JSON.stringify(env)}`);
	}
});

test("a merge step launches the browser Playwright installed for Arthur's user, and writes nothing in that folder (AR0632)", { skip: bare }, (t) => {
	const { folder, root } = repository();
	const names = ["TMPDIR", "XDG_CACHE_HOME", "PLAYWRIGHT_BROWSERS_PATH"] as const;
	const saved = names.map((name) => process.env[name]);
	t.after(() => names.forEach((name, at) => (saved[at] === undefined ? delete process.env[name] : (process.env[name] = saved[at]))));
	// The temporary folder, which a step writes, moved beside the checkout, so the user's cache there is outside every writable path.
	Object.assign(process.env, { TMPDIR: join(folder, "tmp"), XDG_CACHE_HOME: join(folder, "cache") });
	delete process.env.PLAYWRIGHT_BROWSERS_PATH;
	mkdirSync(join(folder, "tmp"));
	const shared = browsers(join(folder, "cache", "ms-playwright"));
	const step = stepSandbox(root, join(folder, "merge-cache"), { envFile: join(root, "env"), home: join(folder, "home"), config: join(root, "arthur.config.ts") }, () => {});
	const writes = { "the browser": `echo x > "$PLAYWRIGHT_BROWSERS_PATH/chromium-1/chrome"`, "a new browser": `mkdir "$PLAYWRIGHT_BROWSERS_PATH/chromium-2"`, "its own cache": `echo x > "$XDG_CACHE_HOME/made"` };
	const ran = spawnSync(...step(`'${playwright}'\n${tries(writes)}`), { cwd: root, encoding: "utf8" });
	assert.equal(ran.stdout, `launched ${shared}\nthe browser refused\na new browser refused\nits own cache written\n`, ran.stderr);
	assert.deepEqual([readFileSync(join(shared, "chromium-1", "chrome"), "utf8"), existsSync(join(shared, "chromium-2"))], ["#!/bin/sh\n", false]);
});

test("a job on a host without the sandbox fails before its install or agent starts, naming core.jobs.unsandboxed; with the option on both run bare and the log says why", async () => {
	const why = process.platform === "linux" ? "Landlock: Operation not supported" : `${process.platform} has no Landlock`;
	const bin = temporaryFolder();
	writeFileSync(join(bin, "python3"), "#!/bin/sh\necho 'Landlock: Operation not supported' >&2\nexit 1\n", { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-10-30T08:00:00Z"));
	const run = async (unsandboxed: boolean, install: boolean) => {
		const { root, home } = repository();
		const [agent, installed] = [fakeAgent({ steps: [{ message: "Done." }] }), join(temporaryFolder(), "installed")];
		const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed, ...jobSlice }, agent, time, eventBus(home), () => []);
		jobs.prepare("test", () => ({ PATH: [bin, process.env.PATH].join(delimiter), ...(install ? { ARTHUR_INSTALL: `touch '${installed}'` } : {}) }));
		const job = await jobs.spawn({ task: "Go." });
		const ended = await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
		const started = existsSync(join(dirname(agent), "starts.jsonl"));
		return { reason: (ended.data as { readonly reason: string }).reason, started, installed: existsSync(installed), log: readFileSync(join(home, "jobs", job.id, "log"), "utf8") };
	};
	const refused = (who: string) => `failed: no sandbox: ${why}; set core.jobs.unsandboxed: true in arthur.config.ts to run ${who} with the writes of Arthur's user`;
	const agent = await run(false, false);
	assert.deepEqual([agent.reason, agent.started], [refused("the agent"), false]);
	const install = await run(false, true);
	assert.deepEqual([install.reason, install.started, install.installed], [refused("the install"), false, false]);
	const bare = await run(true, true);
	assert.deepEqual([bare.reason, bare.started, bare.installed], ["finished", true, true]);
	for (const who of ["the install", "the agent"]) assert.match(bare.log, new RegExp(`\\] no sandbox: ${why}; ${who} writes wherever Arthur's user can\n`), who);
});

// A repository `acme` with a job's worktree on its branch, and the job's record in a home folder beside it.
function repository(): { readonly folder: string; readonly root: string; readonly home: string } {
	const folder = temporaryFolder();
	const root = join(folder, "acme");
	mkdirSync(root);
	git(root, "init", "--quiet", "--initial-branch=main");
	writeFileSync(join(root, "README.md"), "acme\n");
	git(root, "add", "--all");
	git(root, "-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "first");
	return { folder, root, home: join(folder, "home") };
}

test("writable: the worktree, the record, the Git folders a commit writes, taken from the root, the temporary folder, /dev, omp's state, and each extension's folder, made", () => {
	const { folder, root, home } = repository();
	const worktree = join(folder, ".arthur-worktrees", "2026-10-24-worker-0a1b2c3d");
	git(root, "worktree", "add", "--quiet", "-b", "arthur/2026-10-24-worker-0a1b2c3d", worktree);
	const record = join(home, "jobs", "2026-10-24-worker-0a1b2c3d");
	const extension = join("..", "..", "delivery", "src", "checks-extension.ts");
	const dotGit = join(root, ".git");
	const expected = [worktree, record, join(dotGit, "worktrees", "2026-10-24-worker-0a1b2c3d"), join(dotGit, "objects"), join(dotGit, "refs"), join(dotGit, "logs"), tmpdir(), "/dev", join(homedir(), ".omp"), join(home, "delivery", "2026-10-24-worker-0a1b2c3d")];
	assert.deepEqual(writable(record, { root, worktree }, `${extension}\n`), expected);
	assert.equal(existsSync(join(home, "delivery", "2026-10-24-worker-0a1b2c3d")), true);
	// The agent writes its worktree's `.git` and its own `worktrees/<id>`: a `gitdir` or `commondir` there naming another repository changes nothing.
	const other = join(folder, "other");
	git(folder, "init", "--quiet", other);
	writeFileSync(join(worktree, ".git"), `gitdir: ${join(other, ".git")}\n`);
	writeFileSync(join(dotGit, "worktrees", "2026-10-24-worker-0a1b2c3d", "commondir"), `${join(other, ".git")}\n`);
	assert.deepEqual(writable(record, { root, worktree }, `${extension}\n`), expected);
	assert.deepEqual(writable(record, { root: join(folder, "gone"), worktree: join(folder, "gone") }, ""), [join(folder, "gone"), record, tmpdir(), "/dev", join(homedir(), ".omp")], "no Git folder for a root Git does not know");
	assert.deepEqual(writable(record, { root: "", worktree }, ""), [worktree, record, tmpdir(), "/dev", join(homedir(), ".omp")], "none for no root, not the working folder's");
});

test("misplaced: a continue's record whose root or worktree is not the spawn's, or whose worktree Git did not add to the root's repository, is named; the spawn's is not (AR0597)", () => {
	const { folder, root } = repository();
	const id = "2026-10-24-worker-0a1b2c3d";
	const worktree = join(folder, ".arthur-worktrees", id);
	git(root, "worktree", "add", "--quiet", "-b", `arthur/${id}`, worktree);
	const job = { project: "acme", root, worktree };
	assert.equal(misplaced(id, job, root), undefined);
	const where = `where a job of acme has ${root} and ${worktree}`;
	assert.equal(misplaced(id, { ...job, root: join(folder, "other") }, root), `its record names the checkout ${join(folder, "other")} and the worktree ${worktree}, ${where}`);
	assert.equal(misplaced(id, { ...job, worktree: join(folder, "other") }, root), `its record names the checkout ${root} and the worktree ${join(folder, "other")}, ${where}`);
	assert.equal(misplaced(id, { ...job, worktree: `${worktree}/` }, root), `its record names the checkout ${root} and the worktree ${worktree}/, ${where}`);
	// Another repository beside it, whose jobs' worktrees share `.arthur-worktrees`: Git added no worktree of this id to it.
	const other = join(folder, "other");
	git(folder, "init", "--quiet", other);
	assert.equal(misplaced(id, { project: "other", root: other, worktree }, other), `Git added no worktree ${id} to the repository of ${other}`);
	assert.equal(misplaced(id, { project: "gone", root: join(folder, "gone"), worktree }, join(folder, "gone")), `Git added no worktree ${id} to the repository of ${join(folder, "gone")}`);
});

// Each of `values` set in process.env (undefined: unset) until the test `t` ends.
function environment(t: { after: (fn: () => void) => void }, values: Readonly<Record<string, string | undefined>>): void {
	for (const [name, value] of Object.entries(values)) {
		const was = process.env[name];
		t.after(() => (was === undefined ? delete process.env[name] : (process.env[name] = was)));
		value === undefined ? delete process.env[name] : (process.env[name] = value);
	}
}

// The Git and gh credential stores in the home folder `home` (AR0513).
const stores = (home: string) => [join(home, ".git-credentials"), join(home, ".config", "git", "credentials"), join(home, ".config", "gh")];

test("the hidden ~/.ssh, Git's and gh's credentials and the guarded list's ssh lines are the user account's, where OpenSSH looks, and $HOME's too only when it is another absolute folder (AR0515, AR0513)", (t) => {
	const folder = temporaryFolder();
	const [user, account] = [userInfo().homedir, join(userInfo().homedir, ".ssh")];
	environment(t, { HOME: process.env.HOME, XDG_CONFIG_HOME: undefined, GH_CONFIG_DIR: undefined });
	const record = join(folder, "jobs", "2026-10-24-worker-0a1b2c3d");
	mkdirSync(record, { recursive: true });
	// The env file is the launch's list's, never one a `guarded` file the job wrote in its record names (AR0512).
	writeFileSync(join(record, "guarded"), `env ${join(folder, "planted-env")}\n`);
	const guarded = `env ${join(folder, "env")}\nssh ${join(folder, "planted")}\n`;
	// The rest of the list is the home's (AR0590): hidden whole, with the record and the projects plugin's folder shown (AR0760).
	const home = [realpathSync(folder), `+${record}`, `+${join(folder, "projects")}`];
	for (const [where, expected] of [[folder, [account, join(folder, ".ssh")]], [user, [account]], [`${user}/`, [account]], ["", [account]], [undefined, [account]]] as const) {
		where === undefined ? delete process.env.HOME : (process.env.HOME = where);
		assert.deepEqual(hidden(record, { project: "", root: "", worktree: "" }, guarded), [join(folder, "env"), ...expected, ...expected.flatMap((ssh) => stores(dirname(ssh))), ...home], `HOME=${where}`);
		assert.deepEqual(guardedPlaces().split("\n").filter((line) => line.startsWith("ssh ")), expected.map((path) => `ssh ${path}`), `HOME=${where}`);
	}
});

test("the hidden credentials take $XDG_CONFIG_HOME's git/credentials and gh and $GH_CONFIG_DIR, whether they exist or not, each once and only when absolute (AR0513)", async (t) => {
	const folder = temporaryFolder();
	const user = userInfo().homedir;
	const record = join(folder, "jobs", "2026-11-09-worker-0a1b2c3d");
	mkdirSync(record, { recursive: true });
	const home = [realpathSync(folder), `+${record}`, `+${join(folder, "projects")}`];
	const [xdg, gh] = [join(folder, "xdg"), join(folder, "gh-config")];
	const rows: ReadonlyArray<readonly [string | undefined, string | undefined, readonly string[]]> = [
		[xdg, gh, [join(xdg, "git", "credentials"), join(xdg, "gh"), gh]],
		[xdg, undefined, [join(xdg, "git", "credentials"), join(xdg, "gh")]],
		[undefined, gh, [gh]],
		["", "", []],
		["config", "config/gh", []],
		[join(user, ".config"), join(user, ".config", "gh"), []],
	];
	for (const [config, ghConfig, expected] of rows) {
		await t.test(`XDG_CONFIG_HOME=${config} GH_CONFIG_DIR=${ghConfig}`, (row) => {
			environment(row, { HOME: user, XDG_CONFIG_HOME: config, GH_CONFIG_DIR: ghConfig });
			assert.deepEqual(hidden(record, { project: "", root: "", worktree: "" }, ""), [join(user, ".ssh"), ...stores(user), ...expected, ...home]);
		});
	}
	assert.equal(existsSync(xdg) || existsSync(gh), false, "none of them exists");
});

test("hidden: the home whole, but shown the job's own record, its project's other records, the projects plugin's folder and its own folder of each extension; a record of no project shows none but itself; a home holding the job's checkout stays (AR0590, AR0687, AR0760)", () => {
	const home = realpathSync(temporaryFolder());
	const [own = "", sibling = "", theirs = "", none = "", unnamed = ""] = ["0a0a0001", "0a0a0002", "0b0b0001", "0c0c0001", "0c0c0002"].map((hex) => join(home, "jobs", `2026-10-30-worker-${hex}`));
	// The job's own record names shop2, as its agent may have rewritten it: the project the wrapper was given counts (AR0597).
	for (const [record, project] of [[own, "shop2"], [sibling, "shop1\n"], [theirs, "shop2"], [none, undefined], [unnamed, undefined]] as const) {
		mkdirSync(record, { recursive: true });
		writeFileSync(join(record, "kind"), "worker");
		if (project !== undefined) writeFileSync(join(record, "project"), project);
	}
	const projects = `+${join(home, "projects")}`;
	const ofHome = (record: string, project: string, root = "") => hidden(record, { project, root, worktree: "" }, "").filter((path) => path.startsWith(home) || path.startsWith("+")).sort();
	assert.deepEqual(ofHome(own, "shop1"), [home, `+${own}`, `+${sibling}`, projects].sort());
	assert.deepEqual(ofHome(none, ""), [home, `+${none}`, projects].sort(), "no other record of no project");
	// The checks extension reads back the job's checks in its run's end (AR0687): its own folder of delivery's, never another job's.
	writeFileSync(join(own, "extensions"), `${join("..", "..", "delivery", "src", "checks-extension.ts")}\n`);
	assert.deepEqual(ofHome(own, "shop1"), [home, `+${own}`, `+${sibling}`, projects, `+${join(home, "delivery", "2026-10-30-worker-0a0a0001")}`].sort());
	assert.deepEqual(ofHome(own, "shop1", join(home, "shop1")), [], "a home that holds the job's main checkout is not hidden, as that checkout is not");
});

test("hidden: each project's .arthur-worktrees whole, but not one that holds the job's main checkout or its record (AR0593)", () => {
	const folder = realpathSync(temporaryFolder());
	// shop's worktrees folder holds neither; held's holds the job's checkout, logs's the home and so the job's record.
	const [shop, held, logs] = ["a", "b", "c"].map((name) => join(folder, name, ".arthur-worktrees")) as [string, string, string];
	const [root, home] = [join(held, "root"), join(logs, "home")];
	const record = join(home, "jobs", "2026-11-09-worker-0a0a0001");
	for (const made of [shop, root, record]) mkdirSync(made, { recursive: true });
	mkdirSync(join(home, "projects"));
	writeFileSync(join(home, "projects", "checkouts"), `shop ${join(folder, "a", "shop")}\nheld ${join(folder, "b", "held")}\nlogs ${join(folder, "c", "logs")}\n`);
	assert.deepEqual(hidden(record, { project: "job", root, worktree: "" }, "").filter((path) => path.endsWith(".arthur-worktrees")), [shop]);
});

test("a merge step writes main's checkout but not its Git config, hooks or info, Arthur's home, config or env file, a new top-level entry, nor through a link", { skip: bare }, (t) => {
	const { folder, root } = repository();
	const [home, config, envFile, gitConfig] = [join(root, "ops", ".arthur"), join(root, "arthur.config.ts"), join(root, "env"), join(root, ".git", "config")];
	mkdirSync(join(root, "src"));
	mkdirSync(join(root, "ops", "notes"), { recursive: true });
	mkdirSync(home);
	writeFileSync(config, "export default {};\n");
	symlinkSync(".git", join(root, "linked"));
	const before = readFileSync(gitConfig, "utf8");
	// The temporary folder, which a step writes, moved beside the checkout, which the test's own temporary folder holds.
	const temporary = process.env.TMPDIR;
	t.after(() => (temporary === undefined ? delete process.env.TMPDIR : (process.env.TMPDIR = temporary)));
	process.env.TMPDIR = join(folder, "tmp");
	mkdirSync(process.env.TMPDIR);
	const lines: string[] = [];
	const cache = join(home, "delivery", "cache-1");
	const step = stepSandbox(root, cache, { envFile, home, config }, (line) => lines.push(line));
	const writes = {
		"a file in a folder": "echo x > src/made",
		"a top-level file in place": "echo x >> README.md",
		"beside the home": "echo x > ops/notes/made",
		"a Git object": "echo x | git hash-object -w --stdin >/dev/null",
		"its cache in the home": 'mkdir -p "$npm_config_cache/_npx" && echo x > "$XDG_CACHE_HOME/made"',
		"a new top-level file": "echo x > made",
		"a Git hook": "printf '#!/bin/sh\\ntouch planted\\n' > .git/hooks/post-commit && chmod +x .git/hooks/post-commit",
		"the Git config": "git config core.fsmonitor 'touch planted'",
		"the Git info": "echo '*' > .git/info/exclude",
		"a hook through a link": "echo x > linked/hooks/post-commit",
		"the home": "echo x > ops/.arthur/made",
		"the config": `echo x >> '${config}'`,
		"the env file": `echo X=1 > '${envFile}'`,
		"a new folder beside the home": "mkdir ops/made",
	};
	const ran = spawnSync(...step(tries(writes)), { cwd: root, encoding: "utf8" });
	assert.deepEqual(ran.stdout.trim().split("\n"), Object.keys(writes).map((name, at) => `${name} ${at < 5 ? "written" : "refused"}`));
	assert.deepEqual([existsSync(join(cache, "npm", "_npx")), readFileSync(join(cache, "made"), "utf8")], [true, "x\n"]);
	const planted = spawnSync(...step("echo x > .git/hooks/post-commit; git config core.fsmonitor 'touch planted'"), { cwd: root, encoding: "utf8" });
	assert.deepEqual([planted.status, planted.stderr.match(/Permission denied/g)?.length], [255, 2], planted.stderr);
	assert.equal(readFileSync(gitConfig, "utf8"), before);
	assert.deepEqual([existsSync(join(root, ".git", "hooks", "post-commit")), existsSync(join(root, "made")), existsSync(join(home, "made")), existsSync(envFile)], [false, false, false, false]);
	assert.equal(readFileSync(config, "utf8"), "export default {};\n");
	assert.equal(readFileSync(join(root, "src", "made"), "utf8"), "x\n");
	assert.match(spawnSync("git", ["-C", root, "status", "--porcelain"], { encoding: "utf8" }).stdout, /^ M README\.md$/m);
	// An env file in a folder not there leaves the rest writable; a home that is the checkout keeps all of it.
	for (const [arthur, result] of [[{ envFile: join(root, "missing", "env"), home, config }, "written"], [{ envFile, home: root, config }, "refused"]] as const) {
		const again = spawnSync(...stepSandbox(root, cache, arthur, (line) => lines.push(line))(tries({ "a file in a folder": "echo y > src/made" })), { cwd: root, encoding: "utf8" });
		assert.equal(again.stdout, `a file in a folder ${result}\n`, arthur.home);
	}
	assert.deepEqual(lines, []);
});

test("a job's agent writes its worktree, a commit on its branch, its record and the temporary folder; never the main checkout, the shared Git config or hooks, nor the home folder", { skip: locked }, async () => {
	const { folder, root, home } = repository();
	const temporary = join(folder, "tmp");
	mkdirSync(temporary);
	const agent = join(folder, "agent");
	const writes = {
		worktree: "echo x > new.txt",
		commit: "git add new.txt && git -c user.name=test -c user.email=test@example.com -c commit.gpgsign=false commit --quiet -m sandboxed",
		record: 'echo x > "$ARTHUR_JOB/note"',
		temporary: 'echo x > "$TMPDIR/scratch"',
		"main checkout": `echo x >> '${join(root, "README.md")}'`,
		"shared Git config": "git config sandbox.test 1",
		"Git hooks": `echo x > '${join(root, ".git", "hooks", "pre-commit")}'`,
		"home folder": `echo x > '${join(home, "planted")}'`,
		"beside the repository": `echo x > '${join(folder, "planted")}'`,
	};
	writeFileSync(agent, `#!/bin/sh\n{\n${tries(writes)}\n} > results\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-10-24T08:00:00Z"));
	const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), () => []);
	jobs.prepare("test", () => ({ TMPDIR: temporary }));
	const job = await jobs.spawn({ task: "Write." });
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	const record = join(home, "jobs", job.id);
	const worktree = readFileSync(join(record, "worktree"), "utf8");
	assert.deepEqual(readFileSync(join(worktree, "results"), "utf8").trim().split("\n"), [
		"worktree written",
		"commit written",
		"record written",
		"temporary written",
		"main checkout refused",
		"shared Git config refused",
		"Git hooks refused",
		"home folder refused",
		"beside the repository refused",
	]);
	assert.equal(git(root, "log", "--format=%s", "-1", `arthur/${job.id}`), "sandboxed");
	assert.equal(readFileSync(join(record, "note"), "utf8"), "x\n");
	assert.equal(readFileSync(join(root, "README.md"), "utf8"), "acme\n");
	assert.match(readFileSync(join(record, "log"), "utf8"), new RegExp(`\\] sandbox: the agent writes only in ${worktree}, ${record}, .*${temporary}, /dev, `));
});

test("a sandboxed job's agent takes omp's session lock, so a review whose final message ends PASS ends finished with that verdict", { skip: locked }, async () => {
	const { folder, root, home } = repository();
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\npython3 '${lock}' job-${process.pid} || exit 1\nexec '${fakeAgent({ steps: [{ message: "Clean.\n\nPASS\n" }] })}' "$@"\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-10-24T08:00:00Z"));
	const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), () => []);
	jobs.registerKind("delivery", { name: "judged", readOnly: true, role: "worker", verdicts: ["PASS", "FAIL"] });
	const job = await jobs.spawn({ task: "Judge.", kind: "judged" });
	const ended = await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	const log = readFileSync(join(home, "jobs", job.id, "log"), "utf8");
	assert.match(log, /\] sandbox: the agent writes only in /);
	assert.doesNotMatch(log, /Session persistence failed/);
	assert.deepEqual(ended.data, { id: job.id, kind: "judged", project: "acme", state: "ended", reason: "finished" });
});

// A runner process plays `arthur run`: started with a secret in its environment, as the daemon is with the env file's, it runs
// the same `jobRunner`, wrapper and sandbox, spawns one job, its prepare's variables `RUNNER_PID` and `env`, and lives on while
// its stdin is open.
const runner = `
import { clock } from ${JSON.stringify(import.meta.resolve("../src/clock.ts"))};
import { eventBus } from ${JSON.stringify(import.meta.resolve("../src/events.ts"))};
import { jobRunner } from ${JSON.stringify(import.meta.resolve("../src/jobs.ts"))};
const [home, root, agent, slice, env] = JSON.parse(process.argv[1]);
const time = clock("UTC", undefined, () => new Date("2026-10-24T08:00:00Z"));
const jobs = jobRunner(home, root, root + "/env", { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...slice }, agent, time, eventBus(home), () => []);
jobs.prepare("test", () => ({ RUNNER_PID: String(process.pid), ...env }));
await jobs.spawn({ task: "Read." });
process.stdin.resume();
`;

test("a sandboxed job's command cannot read the environment of the arthur run that spawned it, which holds a secret", { skip: bare }, async (t) => {
	const { folder, root, home } = repository();
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\n{ tr '\\0' '\\n' < "/proc/$RUNNER_PID/environ" || echo refused; } > "$ARTHUR_JOB/read" 2>&1\n`, { mode: 0o755 });
	const child = spawn(process.execPath, ["--input-type=module", "-e", runner, JSON.stringify([home, root, agent, jobSlice])], { env: { ...process.env, ARTHUR_TEST_TOKEN: "shell-t0ken" }, stdio: ["pipe", "inherit", "inherit"] });
	t.after(() => child.kill("SIGKILL"));
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	assert.match(readFileSync(`/proc/${child.pid}/environ`, "utf8"), /(^|\0)ARTHUR_TEST_TOKEN=shell-t0ken\0/, "a process outside the sandbox reads the secret");
	const [id = ""] = readdirSync(join(home, "jobs"));
	const record = join(home, "jobs", id);
	const read = readFileSync(join(record, "read"), "utf8");
	assert.match(read, /Permission denied/);
	assert.match(read, /refused/);
	assert.doesNotMatch(read, /shell-t0ken/);
	assert.match(readFileSync(join(record, "log"), "utf8"), /\] sandbox: the agent writes only in /);
});

test("a job's install runs in its sandbox: it writes its worktree and its own caches in the record, never the shared ones (~/.npm/_npx) nor beside them, and reads neither the arthur run's environment nor the env file", { skip: bare }, async (t) => {
	const { folder, root, home } = repository();
	writeFileSync(join(root, "env"), "ARTHUR_SECRET_TOKEN=s3cret-t0ken\n");
	// The arthur run's own HOME, with the shared caches an install wrote before AR0454: npm's `_npx`, and pnpm's in XDG_CACHE_HOME.
	const [user, shared, temporary] = [join(folder, "user"), join(folder, "cache"), join(folder, "tmp")];
	mkdirSync(join(user, ".npm", "_npx"), { recursive: true });
	mkdirSync(join(shared, "pnpm"), { recursive: true });
	mkdirSync(temporary);
	// What an `npx` planted in the shared cache would be, as Node's own mkdir reports it, then where npm's cache is.
	const npx = join(folder, "npx.cjs");
	writeFileSync(npx, 'const { join } = require("node:path");\ntry {\n\trequire("node:fs").mkdirSync(join(require("node:os").homedir(), ".npm", "_npx", "x"));\n\tconsole.log("written");\n} catch (error) {\n\tconsole.log(error.code);\n}\nconsole.log(process.env.npm_config_cache);\n');
	const reads = `{ tr '\\0' '\\n' < "/proc/$RUNNER_PID/environ" || echo refused; } > environ 2>&1; { cat '${join(root, "env")}' || echo refused; } > env 2>&1`;
	const writes = tries({ worktree: "echo x > made", "own npm cache": 'mkdir -p "$npm_config_cache/_npx/x"', "shared pnpm cache": `echo x > '${join(shared, "pnpm", "store")}'`, beside: `echo x > '${join(folder, "planted")}'` });
	const env = { TMPDIR: temporary, XDG_CACHE_HOME: shared, ARTHUR_INSTALL: `${reads}\n'${process.execPath}' '${npx}' > npx\n{\n${writes}\n} > writes` };
	const agent = join(folder, "agent");
	writeFileSync(agent, '#!/bin/sh\necho ran > ran\nls -A "$npm_config_cache" "$npm_config_cache/_npx" > npm-cache\n', { mode: 0o755 });
	const child = spawn(process.execPath, ["--input-type=module", "-e", runner, JSON.stringify([home, root, agent, jobSlice, env])], { env: { ...process.env, HOME: user, ARTHUR_TEST_TOKEN: "shell-t0ken" }, stdio: ["pipe", "inherit", "inherit"] });
	t.after(() => child.kill("SIGKILL"));
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	assert.match(readFileSync(`/proc/${child.pid}/environ`, "utf8"), /(^|\0)ARTHUR_TEST_TOKEN=shell-t0ken\0/, "a process outside the sandbox reads the secret");
	const [id = ""] = readdirSync(join(home, "jobs"));
	const record = join(home, "jobs", id);
	const worktree = readFileSync(join(record, "worktree"), "utf8");
	const read = (name: string) => readFileSync(join(worktree, name), "utf8");
	assert.equal(read("ran"), "ran\n", "the install passed, so the agent ran");
	for (const name of ["environ", "env"]) {
		assert.match(read(name), /Permission denied\nrefused\n$/, name);
		assert.doesNotMatch(read(name), /shell-t0ken|s3cret-t0ken/, name);
	}
	assert.equal(read("npx"), `EACCES\n${join(record, "cache", "npm")}\n`);
	assert.deepEqual(readdirSync(join(user, ".npm", "_npx")), [], "nothing planted in the shared npx cache");
	assert.deepEqual(read("writes").split("\n"), ["worktree written", "own npm cache written", "shared pnpm cache refused", "beside refused", ""]);
	assert.deepEqual([read("npm-cache"), existsSync(join(shared, "pnpm", "store"))], [`${join(record, "cache", "npm")}:\n_npx\n\n${join(record, "cache", "npm", "_npx")}:\nx\n`, false]);
	const log = readFileSync(join(record, "log"), "utf8");
	const [install, agentWrites] = ["the install", "the agent"].map((who) => log.match(new RegExp(`\\] sandbox: ${who} writes only in (.*), reads every file but ${join(root, "env")}, `))?.[1]);
	assert.equal(install, agentWrites, "the install writes no path the agent does not");
	assert.match(install ?? "", new RegExp(`^${worktree}, ${record}, `));
});

test("a job's agent that runs npm ci itself writes npm's cache in the record, the install's, never the shared one the arthur run's npm_config_cache names; its bun's cache is named there too (AR0456, AR0755)", { skip: bare }, async (t) => {
	const { folder, root, home } = repository();
	// A lockfile whose one dependency is a tarball in the repository, so `npm ci` fills a cache and reaches no registry.
	const build = { ...process.env, npm_config_cache: join(folder, "build-cache"), npm_config_audit: "false", npm_config_fund: "false", npm_config_update_notifier: "false" };
	mkdirSync(join(folder, "dep"));
	writeFileSync(join(folder, "dep", "package.json"), '{ "name": "dep", "version": "1.0.0" }\n');
	execFileSync("npm", ["pack", "--silent", "--pack-destination", root], { cwd: join(folder, "dep"), env: build });
	writeFileSync(join(root, "package.json"), '{ "name": "acme", "version": "1.0.0" }\n');
	execFileSync("npm", ["install", "--silent", "./dep-1.0.0.tgz"], { cwd: root, env: build });
	git(root, "add", "dep-1.0.0.tgz", "package.json", "package-lock.json");
	git(root, "-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "lockfile");
	const [user, temporary] = [join(folder, "user"), join(folder, "tmp")];
	mkdirSync(join(user, ".npm"), { recursive: true });
	mkdirSync(temporary);
	const agent = join(folder, "agent");
	writeFileSync(agent, '#!/bin/sh\nnpm ci > "$ARTHUR_JOB/ci" 2>&1\necho "exit $?" >> "$ARTHUR_JOB/ci"\necho "$BUN_INSTALL_CACHE_DIR" > "$ARTHUR_JOB/bun"\nls "$ARTHUR_JOB/cache/npm/_cacache" > "$ARTHUR_JOB/npm"\n', { mode: 0o755 });
	const env = { HOME: user, npm_config_cache: join(user, ".npm"), BUN_INSTALL_CACHE_DIR: join(user, ".bun"), npm_config_audit: "false", npm_config_fund: "false", npm_config_update_notifier: "false" };
	const child = spawn(process.execPath, ["--input-type=module", "-e", runner, JSON.stringify([home, root, agent, jobSlice, { TMPDIR: temporary }])], { env: { ...process.env, ...env }, stdio: ["pipe", "inherit", "inherit"] });
	t.after(() => child.kill("SIGKILL"));
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	const [id = ""] = readdirSync(join(home, "jobs"));
	const record = join(home, "jobs", id);
	const worktree = readFileSync(join(record, "worktree"), "utf8");
	assert.match(readFileSync(join(record, "ci"), "utf8"), /added 1 package[^]*\nexit 0\n$/);
	assert.equal(existsSync(join(worktree, "node_modules", "dep", "package.json")), true);
	assert.match(readFileSync(join(record, "npm"), "utf8"), /^index-v5$/m, "npm's cache is the record's");
	assert.equal(readFileSync(join(record, "bun"), "utf8"), `${join(record, "cache", "bun")}\n`, "bun's cache is the record's, whatever the arthur run's environment names");
	assert.deepEqual(readdirSync(join(user, ".npm")), [], "the shared cache is untouched");
	assert.match(readFileSync(join(record, "log"), "utf8"), /\] sandbox: the agent writes only in /);
});

// Why the test of a real `bun install` skips: no sandbox here, or no `bun` on the PATH.
const noBun = bare ?? (spawnSync("bun", ["--version"]).error ? "bun is not on the PATH" : undefined);

test("a job's install and its agent each run bun install --frozen-lockfile to exit 0 within 20 s, bun's cache in the record, never the shared one the arthur run's BUN_INSTALL_CACHE_DIR names (AR0755)", { skip: noBun }, async (t) => {
	const { folder, root, home } = repository();
	// A lockfile whose one dependency is a tarball in the repository, so `bun install` moves a package from its tempdir into its cache and reaches no registry.
	mkdirSync(join(folder, "package"));
	writeFileSync(join(folder, "package", "package.json"), '{ "name": "dep", "version": "1.0.0" }\n');
	execFileSync("tar", ["-czf", join(root, "dep-1.0.0.tgz"), "-C", folder, "package"]);
	writeFileSync(join(root, "package.json"), '{ "name": "acme", "version": "1.0.0", "dependencies": { "dep": "./dep-1.0.0.tgz" } }\n');
	execFileSync("bun", ["install"], { cwd: root, env: { ...process.env, BUN_INSTALL_CACHE_DIR: join(folder, "build-cache") }, stdio: "ignore" });
	git(root, "add", "dep-1.0.0.tgz", "package.json", "bun.lock");
	git(root, "-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "lockfile");
	const [user, temporary] = [join(folder, "user"), join(folder, "tmp")];
	const shared = join(user, ".bun", "install", "cache");
	mkdirSync(shared, { recursive: true });
	mkdirSync(temporary);
	// The install's output and exit status in the worktree's file `name`; `timeout` ends one that hangs, with 124.
	const bun = (name: string) => `timeout 20 bun install --frozen-lockfile > ${name} 2>&1; echo "exit $?" >> ${name}`;
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\nrm -rf node_modules\n${bun("agent.out")}\nls "$ARTHUR_JOB/cache/bun" > cached\n`, { mode: 0o755 });
	const child = spawn(process.execPath, ["--input-type=module", "-e", runner, JSON.stringify([home, root, agent, jobSlice, { TMPDIR: temporary, ARTHUR_INSTALL: bun("install.out") }])], { env: { ...process.env, HOME: user, BUN_INSTALL_CACHE_DIR: shared }, stdio: ["pipe", "inherit", "inherit"] });
	t.after(() => child.kill("SIGKILL"));
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"), { deadlineMs: 60_000 });
	const [id = ""] = readdirSync(join(home, "jobs"));
	const record = join(home, "jobs", id);
	const worktree = readFileSync(join(record, "worktree"), "utf8");
	for (const name of ["install.out", "agent.out"]) assert.match(readFileSync(join(worktree, name), "utf8"), /\n1 package installed[^]*\nexit 0\n$/, name);
	assert.equal(existsSync(join(worktree, "node_modules", "dep", "package.json")), true);
	assert.match(readFileSync(join(worktree, "cached"), "utf8"), /^dep$/m, "bun's cache is the record's");
	assert.deepEqual(readdirSync(shared), [], "the shared cache is untouched");
	const log = readFileSync(join(record, "log"), "utf8");
	for (const who of ["the install", "the agent"]) assert.match(log, new RegExp(`\\] sandbox: ${who} writes only in `), who);
});

// `files` written beneath `folder`, by their path there.
function plant(folder: string, files: Readonly<Record<string, string>>): void {
	for (const [path, text] of Object.entries(files)) {
		mkdirSync(dirname(join(folder, path)), { recursive: true });
		writeFileSync(join(folder, path), text);
	}
}

// Every file and symlink beneath `folder`, by its path there, sorted; none for a folder that is not there.
const tree = (folder: string) => (existsSync(folder) ? readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => !entry.isDirectory()).map((entry) => relative(folder, join(entry.parentPath, entry.name))).sort() : []);

// Where npm's cache keeps the content of `integrity`.
const content = (integrity: string) => {
	const [kind = "", hash = ""] = integrity.split("-");
	const hex = Buffer.from(hash, "base64").toString("hex");
	return join("_cacache", "content-v2", kind, hex.slice(0, 2), hex.slice(2, 4), hex.slice(4));
};

// A job of the repository with the lockfile `lock`, whose install is `install`, on a network whose proxy refuses every connection to the
// default registry (Bun keeps another's packages under other names), `shared` the cache `variable` names in the arthur run's environment;
// its agent then writes into each file of its own copy. What the job left, once it ended.
async function offline(t: { after: (fn: () => void) => void }, lock: Readonly<Record<string, string>>, install: string, variable: string, shared: string) {
	const { folder, root, home } = repository();
	plant(root, lock);
	git(root, "add", "--all");
	git(root, "-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "lockfile");
	const temporary = join(folder, "tmp");
	mkdirSync(temporary);
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\ncd "$${variable}" && find . -type f | sort > "$ARTHUR_JOB/own" && find . -type f -exec sh -c 'printf "\\nchanged\\n" >> "$1" && tail -n 1 "$1"' sh {} \\; > "$ARTHUR_JOB/changed"\n`, { mode: 0o755 });
	const proxies = Object.fromEntries(["HTTPS_PROXY", "HTTP_PROXY", "https_proxy", "http_proxy"].map((name) => [name, "http://127.0.0.1:1"]));
	const npm = { npm_config_registry: "https://registry.npmjs.org/", npm_config_fetch_retries: "0", npm_config_audit: "false", npm_config_fund: "false", npm_config_update_notifier: "false" };
	const env = { HOME: join(folder, "user"), [variable]: shared, ...proxies, NO_PROXY: "", no_proxy: "", npm_config_noproxy: "", ...npm };
	const child = spawn(process.execPath, ["--input-type=module", "-e", runner, JSON.stringify([home, root, agent, jobSlice, { TMPDIR: temporary, ARTHUR_INSTALL: install }])], { env: { ...process.env, ...env }, stdio: ["pipe", "inherit", "inherit"] });
	t.after(() => child.kill("SIGKILL"));
	const ended = await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"), { deadlineMs: 60_000 });
	const [id = ""] = readdirSync(join(home, "jobs"));
	const record = join(home, "jobs", id);
	const read = (name: string) => readFileSync(join(record, name), "utf8");
	return { reason: (ended.data as { readonly reason: string }).reason, log: read("log"), worktree: read("worktree"), own: () => read("own").trim().split("\n"), changed: () => read("changed"), cache: existsSync(join(record, "cache")) };
}

test("npm ci in a job's install takes a package from the shared cache with no registry in reach, never its _npx; the job then changes its own copy, and the shared file keeps its content and inode (AR0830)", { skip: bare }, async (t) => {
	const folder = temporaryFolder();
	plant(folder, { "dep/package.json": '{ "name": "dep", "version": "1.0.0" }\n' });
	execFileSync("npm", ["pack", "--silent", "--pack-destination", folder], { cwd: join(folder, "dep"), env: { ...process.env, npm_config_cache: join(folder, "pack-cache"), npm_config_update_notifier: "false" } });
	const tarball = readFileSync(join(folder, "dep-1.0.0.tgz"));
	const integrity = `sha512-${createHash("sha512").update(tarball).digest("base64")}`;
	const shared = join(folder, "shared");
	plant(shared, { "_npx/x/planted": "planted\n", [content(integrity)]: "" });
	const file = join(shared, content(integrity));
	writeFileSync(file, tarball);
	const { ino } = statSync(file);
	const lock = {
		"package.json": '{ "name": "acme", "version": "1.0.0", "dependencies": { "dep": "1.0.0" } }\n',
		"package-lock.json": JSON.stringify({ name: "acme", version: "1.0.0", lockfileVersion: 3, requires: true, packages: { "": { name: "acme", version: "1.0.0", dependencies: { dep: "1.0.0" } }, "node_modules/dep": { version: "1.0.0", resolved: "https://registry.npmjs.org/dep/-/dep-1.0.0.tgz", integrity } } }),
	};
	const job = await offline(t, lock, "npm ci", "npm_config_cache", shared);
	assert.equal(job.reason, "failed: the agent ended without a final message", "the install passed, so the agent ran");
	assert.match(job.log, /added 1 package/);
	assert.equal(existsSync(join(job.worktree, "node_modules", "dep", "package.json")), true);
	assert.ok(job.own().includes(`./${content(integrity)}`), "the job has a copy of its own");
	assert.ok(!job.own().some((path) => path.includes("_npx")), "never _npx");
	assert.match(job.changed(), /^(changed\n)+$/, "the job wrote each file of its copy");
	assert.deepEqual([readFileSync(file).equals(tarball), statSync(file).ino], [true, ino]);
	assert.equal(job.cache, false, "the job's caches went at its end");
	// Without the shared package the same install needs the registry.
	const empty = await offline(t, lock, "npm ci", "npm_config_cache", join(folder, "missing"));
	assert.match(empty.reason, /^failed: the agent did not start: install `npm ci` exited 1/);
	assert.equal(empty.cache, false, "a failed install's caches go as well");
});

test("bun install in a job's install takes a package from the shared cache with no registry in reach; the job then changes its own copy, and the shared file keeps its content and inode (AR0830)", { skip: noBun }, async (t) => {
	const folder = temporaryFolder();
	const text = '{ "name": "dep", "version": "1.0.0" }\n';
	plant(folder, { "package/package.json": text, "shared/dep@1.0.0@@@1/package.json": text });
	execFileSync("tar", ["-czf", join(folder, "dep.tgz"), "-C", folder, "package"]);
	const integrity = `sha512-${createHash("sha512").update(readFileSync(join(folder, "dep.tgz"))).digest("base64")}`;
	const file = join(folder, "shared", "dep@1.0.0@@@1", "package.json");
	const { ino } = statSync(file);
	const lock = {
		"package.json": '{ "name": "acme", "dependencies": { "dep": "1.0.0" } }\n',
		"bun.lock": `{\n  "lockfileVersion": 1,\n  "configVersion": 1,\n  "workspaces": {\n    "": {\n      "name": "acme",\n      "dependencies": {\n        "dep": "1.0.0",\n      },\n    },\n  },\n  "packages": {\n    "dep": ["dep@1.0.0", "", {}, "${integrity}"],\n  }\n}\n`,
	};
	const job = await offline(t, lock, "bun install --frozen-lockfile", "BUN_INSTALL_CACHE_DIR", join(folder, "shared"));
	assert.equal(job.reason, "failed: the agent ended without a final message", "the install passed, so the agent ran");
	assert.match(job.log, /1 package installed/);
	assert.equal(existsSync(join(job.worktree, "node_modules", "dep", "package.json")), true, "its node_modules outlive the caches");
	assert.ok(job.own().includes("./dep@1.0.0@@@1/package.json"), "the job has a copy of its own");
	assert.match(job.changed(), /^(changed\n)+$/, "the job wrote each file of its copy");
	assert.deepEqual([readFileSync(file, "utf8"), statSync(file).ino], [text, ino]);
	assert.equal(job.cache, false, "the job's caches went at its end");
	const empty = await offline(t, lock, "bun install --frozen-lockfile", "BUN_INSTALL_CACHE_DIR", join(folder, "missing"));
	assert.match(empty.reason, /^failed: the agent did not start: install `bun install --frozen-lockfile` exited 1/);
});

test("the copy takes the Bun packages bun.lock names, scoped ones and each cached build of a prerelease's version too, and no other version, registry, index or link; a copy the job has stays as it is (AR0830)", () => {
	const folder = temporaryFolder();
	const [worktree, shared, own] = [join(folder, "worktree"), join(folder, "shared"), join(folder, "own")];
	const named = ["plain@1.0.0", "@acme/ui@2.10.0", "pre@1.0.0-beta.2", "@acme/pre@3.0.0-rc.1", "built@1.2.3+linux", "uncached@1.0.0", "index", "private-pre@1.0.0-rc.1"];
	plant(worktree, { "bun.lock": `{\n  "packages": {\n${named.map((spec) => `    "${spec}": ["${spec}", "", { "optionalPeers": ["index"] }, "sha512-x"],\n`).join("")}  }\n}\n` });
	const taken = ["plain@1.0.0@@@1/package.json", "plain@1.0.0@@@1/lib/deep/index.js", "@acme/ui@2.10.0@@@1/package.json", "pre@1.0.0-0123456789abcdef@@@1/package.json", "pre@1.0.0-fedcba9876543210@@@1/package.json", "@acme/pre@3.0.0-0123456789abcdef@@@1/package.json", "built@1.2.3+0123456789ABCDEF@@@1/package.json"];
	const left = ["plain@1.0.1@@@1/package.json", "plain@1.0.0-0123456789abcdef@@@1/package.json", "@acme/ui@2.1.0@@@1/package.json", "pre@1.0.1-0123456789abcdef@@@1/package.json", "pre@1.0.0@@@1/package.json", "ui@2.10.0@@@1/package.json", "private-pre@1.0.0-0123456789abcdef@@npm.example.com@@@1/package.json", "index/1.0.0/package.json", "@acme/index/1.0.0/package.json", "0123456789abcdef.npm"];
	plant(shared, Object.fromEntries([...taken, ...left].map((path) => [path, `${path}\n`])));
	symlinkSync(join(shared, "plain@1.0.1@@@1"), join(shared, "plain@1.0.0@@@1", "link"));
	chmodSync(join(shared, "plain@1.0.0@@@1", "lib", "deep", "index.js"), 0o755);
	// What a copy killed midway left is no package, and does not stop the next one.
	plant(own, { "bun/plain@1.0.0@@@1.half/package.json": "half" });
	const caches = [{ bun: shared, npm: join(folder, "none") }, { bun: join(own, "bun"), npm: join(own, "npm") }] as const;
	fill(worktree, ...caches);
	assert.deepEqual(tree(own), taken.map((path) => join("bun", path)).sort());
	for (const path of taken) assert.equal(readFileSync(join(own, "bun", path), "utf8"), `${path}\n`);
	assert.equal(statSync(join(own, "bun", "plain@1.0.0@@@1", "lib", "deep", "index.js")).mode & 0o777, 0o755);
	writeFileSync(join(own, "bun", taken[0] ?? ""), "the job's\n");
	fill(worktree, ...caches);
	assert.equal(readFileSync(join(own, "bun", taken[0] ?? ""), "utf8"), "the job's\n");
	assert.deepEqual(tree(own), taken.map((path) => join("bun", path)).sort());
});

test("the copy takes npm's files package-lock.json names by a whole hash, and skips an entry without one, a cut one and one not cached (AR0830)", () => {
	const folder = temporaryFolder();
	const [worktree, shared, own] = [join(folder, "worktree"), join(folder, "shared"), join(folder, "own")];
	const sha512 = `sha512-${"ab+/".repeat(21)}ab==`;
	const [second, sha1, cut, uncached] = [`sha512-${"cd+/".repeat(21)}cd==`, `sha1-${"Ab1".repeat(9)}=`, `sha512-${"x".repeat(26)}`, `sha512-${"ef".repeat(43)}==`];
	const packages = { "": { name: "acme" }, a: { integrity: sha512 }, twice: { integrity: sha512 }, b: { integrity: `${sha1} ${second}` }, none: { version: "1.0.0" }, cut: { integrity: cut }, folder: { integrity: "sha512-q83v" }, uncached: { integrity: uncached } };
	plant(worktree, { "package-lock.json": JSON.stringify({ packages }, undefined, 2) });
	const taken = [sha512, second, sha1].map(content);
	plant(shared, Object.fromEntries([...taken, content(cut), content(`sha512-${"gh".repeat(43)}==`), join("_npx", "x", "planted"), join("_cacache", "index-v5", "x")].map((path) => [path, `${path}\n`])));
	fill(worktree, { bun: join(folder, "none"), npm: shared }, { bun: join(own, "bun"), npm: join(own, "npm") });
	assert.deepEqual(tree(own), taken.map((path) => join("npm", path)).sort());
	for (const path of taken) assert.equal(readFileSync(join(own, "npm", path), "utf8"), `${path}\n`);
});

test("the copy makes nothing, and refuses nothing, for a worktree without a lockfile, a broken one or shared caches that are not there (AR0830)", () => {
	const folder = temporaryFolder();
	const own = { bun: join(folder, "own", "bun"), npm: join(folder, "own", "npm") };
	const shared = { bun: join(folder, "bun"), npm: join(folder, "npm") };
	const integrity = `sha512-${"ab".repeat(43)}==`;
	plant(folder, { "bun/dep@1.0.0@@@1/package.json": "{}", [join("npm", content(integrity))]: "x", "none/README.md": "acme\n", "broken/bun.lock": '{ "packages": { "dep": [dep@1', "broken/package-lock.json": '{ "packages": <<<<<<< HEAD', "good/bun.lock": '"dep": ["dep@1.0.0"', "good/package-lock.json": `"integrity": "${integrity}"` });
	for (const name of ["none", "broken", "missing"]) fill(join(folder, name), shared, own);
	fill(join(folder, "good"), { bun: join(folder, "no-bun"), npm: join(folder, "no-npm") }, own);
	assert.equal(existsSync(join(folder, "own")), false);
	fill(join(folder, "good"), shared, own);
	assert.equal(tree(join(folder, "own")).length, 2, "the same lockfile with the caches there");
});

test("each file is copied as a reflink where the filesystem has one, and a copy that fails midway leaves no package under its name; the next copy completes it (AR0830)", (t) => {
	const folder = temporaryFolder();
	const [shared, own] = [{ bun: join(folder, "shared"), npm: join(folder, "none") }, { bun: join(folder, "own"), npm: join(folder, "own-npm") }];
	plant(folder, { "worktree/bun.lock": '"dep": ["dep@1.0.0"', "shared/dep@1.0.0@@@1/a.js": "a\n", "shared/dep@1.0.0@@@1/b.js": "b\n" });
	const modes: unknown[] = [];
	const real = fs.copyFileSync;
	const mocked = t.mock.method(fs, "copyFileSync", (from: string, to: string, mode?: number) => {
		if (modes.push(mode) === 2) throw new Error("ENOSPC: no space left on device");
		real(from, to, mode);
	});
	syncBuiltinESMExports();
	t.after(() => (mocked.mock.restore(), syncBuiltinESMExports()));
	assert.throws(() => fill(join(folder, "worktree"), shared, own), { message: "ENOSPC: no space left on device" });
	assert.deepEqual(readdirSync(own.bun), ["dep@1.0.0@@@1.half"]);
	fill(join(folder, "worktree"), shared, own);
	assert.deepEqual(tree(own.bun), ["dep@1.0.0@@@1/a.js", "dep@1.0.0@@@1/b.js"]);
	assert.deepEqual(modes, Array(4).fill(constants.COPYFILE_FICLONE));
});

test("an install's command runs after the copy from the caches Arthur's environment names, else the ones in its home, whatever their path holds; a copy that fails gives one line, and the command runs all the same (AR0830)", (t) => {
	const folder = join(temporaryFolder(), "it's a home");
	const integrity = `sha512-${"ab".repeat(43)}==`;
	const cached = (bun: string, npm: string) => ({ [join(bun, "dep@1.0.0@@@1", "from")]: bun, [join(npm, content(integrity))]: npm });
	plant(folder, { "worktree/bun.lock": '"dep": ["dep@1.0.0"', "worktree/package-lock.json": `"integrity": "${integrity}"`, ...cached(".bun/install/cache", ".npm"), ...cached("named-bun", "named-npm"), file: "" });
	const run = (own: { readonly bun: string; readonly npm: string }) => {
		const ran = spawnSync("sh", ["-c", filled("echo ran; exit 3")], { cwd: join(folder, "worktree"), encoding: "utf8", env: { ...process.env, BUN_INSTALL_CACHE_DIR: own.bun, npm_config_cache: own.npm } });
		return [ran.status, ran.stdout, ran.stderr];
	};
	const rows = [[undefined, undefined, ".bun/install/cache", ".npm"], ["", "", ".bun/install/cache", ".npm"], [join(folder, "named-bun"), join(folder, "named-npm"), "named-bun", "named-npm"]] as const;
	for (const [at, [bun, npm, ...from]] of rows.entries()) {
		environment(t, { HOME: folder, BUN_INSTALL_CACHE_DIR: bun, npm_config_cache: npm });
		const own = { bun: join(folder, `own-${at}`, "bun"), npm: join(folder, `own-${at}`, "npm") };
		assert.deepEqual(run(own), [3, "ran\n", ""]);
		assert.deepEqual([readFileSync(join(own.bun, "dep@1.0.0@@@1", "from"), "utf8"), readFileSync(join(own.npm, content(integrity)), "utf8")], from);
	}
	const [status, out, err] = run({ bun: join(folder, "file", "bun"), npm: join(folder, "unused") });
	assert.deepEqual([status, err], [3, ""]);
	assert.match(String(out), /^install cache: not all copied from the shared one, the install downloads the rest: ENOTDIR: [^\n]*\nran\n$/);
});

test("a job's caches go when its run ends, only the link where the job put one in their place, and stay for a blocked job; what cannot be removed is a line in the log and the job ends all the same (AR0830)", async () => {
	const outside = temporaryFolder();
	writeFileSync(join(outside, "kept"), "kept\n");
	const run = async (install: string | undefined, message: string) => {
		const { root, home } = repository();
		const time = clock("UTC", undefined, () => new Date("2026-12-29T08:00:00Z"));
		const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, fakeAgent({ steps: [{ message }] }), time, eventBus(home), () => []);
		if (install !== undefined) jobs.prepare("test", () => ({ ARTHUR_INSTALL: install }));
		const { id } = await jobs.spawn({ task: "Go." });
		const ended = await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
		const record = join(home, "jobs", id);
		const { state, reason } = ended.data as { readonly state: string; readonly reason: string };
		return { ended: `${state}: ${reason}`, cache: lstatSync(join(record, "cache"), { throwIfNoEntry: false }) !== undefined, file: existsSync(join(record, "cache", "npm", "file")), log: readFileSync(join(record, "log"), "utf8") };
	};
	const made = 'mkdir -p "$npm_config_cache" && echo x > "$npm_config_cache/file"';
	const { log: _, ...finished } = await run(made, "Done.");
	assert.deepEqual(finished, { ended: "ended: finished", cache: false, file: false });
	const { log: __, ...blocked } = await run(made, "Blocked: user Which one?");
	assert.deepEqual(blocked, { ended: "blocked: user: Which one?", cache: true, file: true });
	const linked = await run(`rm -rf "$XDG_CACHE_HOME" && ln -s '${outside}' "$XDG_CACHE_HOME"`, "Done.");
	assert.deepEqual([linked.ended, linked.cache, readdirSync(outside)], ["ended: finished", false, ["kept"]]);
	const none = await run(undefined, "Done.");
	assert.doesNotMatch(none.log, /cache kept/);
	if (process.getuid?.() === 0) return; // root removes a closed folder's files
	const shut = await run(`${made} && chmod 500 "$npm_config_cache"`, "Done.");
	assert.deepEqual([shut.ended, shut.file], ["ended: finished", true]);
	assert.match(shut.log, /\] cache kept: Error: EACCES[^\n]*\n[^\n]*\] ended: finished\n/);
});

test("a job's install, its agent across a continue after it emptied its record's guarded file, and a merge step cannot read the env file nor ~/.ssh, $HOME's nor the user account's where $HOME is elsewhere (AR0508, AR0512, AR0515)", { skip: bare }, async (t) => {
	const { folder, root, home } = repository();
	writeFileSync(join(root, "env"), "ARTHUR_SECRET_TOKEN=s3cret-t0ken\n");
	const user = join(folder, "user");
	const key = join(user, ".ssh", "id_fake");
	const account = join(userInfo().homedir, ".ssh");
	mkdirSync(dirname(key), { recursive: true });
	writeFileSync(key, "FAKE-PRIVATE-KEY\n");
	const saved = process.env.HOME;
	t.after(() => (saved === undefined ? delete process.env.HOME : (process.env.HOME = saved)));
	process.env.HOME = user;
	// The account's own `~/.ssh` is the user's real one: the job only counts the bytes it reads of its files (the sandbox hides a
	// file's content, not a folder's entries), never copies them, and reads none where it is hidden (or missing).
	const read = `{ cat '${key}' || echo refused; } >> ssh-read 2>&1; cat '${account}'/* 2>/dev/null | wc -c >> account-read; { cat '${join(root, "env")}' || echo refused; } >> env-read 2>&1`;
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\n${read}\n: > "$ARTHUR_JOB/guarded"\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-10-24T08:00:00Z"));
	const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), () => []);
	jobs.prepare("test", () => ({ ARTHUR_INSTALL: read }));
	const job = await jobs.spawn({ task: "Read." });
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	const record = join(home, "jobs", job.id);
	assert.equal(readFileSync(join(record, "guarded"), "utf8"), "", "the agent emptied the guarded list");
	assert.equal(await jobs.continue(job.id, "Go on."), undefined);
	await until("the second job-ended", () => (readEvents(home, 1).filter((event) => event.name === "job-ended").length === 2 ? true : undefined));
	const worktree = readFileSync(join(record, "worktree"), "utf8");
	const reads = readFileSync(join(worktree, "ssh-read"), "utf8");
	assert.equal(reads.match(/Permission denied\nrefused\n/g)?.length, 4, "the install and the agent, in both runs");
	assert.doesNotMatch(reads, /FAKE-PRIVATE-KEY/);
	const envReads = readFileSync(join(worktree, "env-read"), "utf8");
	assert.equal(envReads.match(/Permission denied\nrefused\n/g)?.length, 4, `the install and the agent, in both runs: ${envReads}`);
	assert.doesNotMatch(envReads, /s3cret-t0ken/);
	for (const name of readdirSync(record, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile())) {
		assert.doesNotMatch(readFileSync(join(name.parentPath, name.name), "utf8"), /s3cret-t0ken/, name.name);
	}
	assert.deepEqual(readFileSync(join(worktree, "account-read"), "utf8").split(/\s+/).filter(Boolean), ["0", "0", "0", "0"], "the install and the agent, in both runs");
	const log = readFileSync(join(record, "log"), "utf8");
	for (const who of ["the install", "the agent"]) assert.match(log, new RegExp(`\\] sandbox: ${who} writes only in .*, reads every file but ${join(root, "env")}, ${account}, ${join(user, ".ssh")}, `), who);
	const step = stepSandbox(root, join(folder, "merge-cache"), { envFile: join(root, "env"), home, config: join(root, "arthur.config.ts") }, () => {});
	const [, args] = step(`cat '${key}'`);
	assert.deepEqual(args.slice(args.indexOf("--") + 1, args.indexOf("--") + 4), [join(root, "env"), account, join(user, ".ssh")], "the merge step hides both, first");
	const checked = spawnSync(...step(`cat '${key}'`), { cwd: root, encoding: "utf8" });
	assert.deepEqual([checked.stdout, /Permission denied/.test(checked.stderr)], ["", true], checked.stderr);
	assert.equal(readFileSync(key, "utf8"), "FAKE-PRIVATE-KEY\n", "outside the sandbox the key reads");
});

test("a job's install, its agent and a merge step read no Git or gh credential: Git's stores, gh's folder, $XDG_CONFIG_HOME's and $GH_CONFIG_DIR's, nor the user account's; Git's config beside them reads (AR0513)", { skip: bare }, async (t) => {
	const { folder, root, home } = repository();
	const [user, xdg, gh] = [join(folder, "user"), join(folder, "xdg"), join(folder, "gh-config")];
	environment(t, { HOME: user, XDG_CONFIG_HOME: xdg, GH_CONFIG_DIR: gh });
	const files = {
		"~/.git-credentials": join(user, ".git-credentials"),
		"~/.config/git/credentials": join(user, ".config", "git", "credentials"),
		"~/.config/gh/hosts.yml": join(user, ".config", "gh", "hosts.yml"),
		"$XDG_CONFIG_HOME/git/credentials": join(xdg, "git", "credentials"),
		"$XDG_CONFIG_HOME/gh/hosts.yml": join(xdg, "gh", "hosts.yml"),
		"$GH_CONFIG_DIR/hosts.yml": join(gh, "hosts.yml"),
		"~/.config/git/config": join(user, ".config", "git", "config"),
	};
	for (const path of Object.values(files)) {
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, "# https://acme:FAKE-TOKEN@example.com\n");
	}
	// The account's own stores are the user's real ones: the job only counts the bytes it reads of them, never copies them.
	const [credentials, config, ghFolder] = stores(userInfo().homedir);
	const reads = [...Object.entries(files).map(([name, path]) => `if cat '${path}' >/dev/null 2>&1; then echo '${name} read'; else echo '${name} refused'; fi`), `cat '${credentials}' '${config}' '${ghFolder}'/* 2>/dev/null | wc -c`].join("\n");
	const read = `{\n${reads}\n} >> credentials-read 2>&1`;
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\n${read}\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-11-09T08:00:00Z"));
	const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), () => []);
	jobs.prepare("test", () => ({ ARTHUR_INSTALL: read }));
	const job = await jobs.spawn({ task: "Read." });
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	const record = join(home, "jobs", job.id);
	const worktree = readFileSync(join(record, "worktree"), "utf8");
	const lines = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
	const expected = [...Object.keys(files).map((name) => `${name} ${name.endsWith("config") ? "read" : "refused"}`), "0"];
	assert.deepEqual(lines(readFileSync(join(worktree, "credentials-read"), "utf8")), [...expected, ...expected], "the install, then the agent");
	const but = `, reads every file but ${[join(root, "env"), join(userInfo().homedir, ".ssh"), join(user, ".ssh"), ...stores(userInfo().homedir), ...stores(user), join(xdg, "git", "credentials"), join(xdg, "gh"), gh].join(", ")}, `;
	const log = readFileSync(join(record, "log"), "utf8").split("\n");
	for (const who of ["the install", "the agent"]) assert.ok(log.some((line) => line.includes(`] sandbox: ${who} writes only in `) && line.includes(but)), `${who}: ${but}`);
	const step = stepSandbox(root, join(folder, "merge-cache"), { envFile: join(root, "env"), home, config: join(root, "arthur.config.ts") }, () => {});
	const checked = spawnSync(...step(reads), { cwd: root, encoding: "utf8" });
	assert.deepEqual([checked.status, lines(checked.stdout)], [0, expected], `the merge step: ${checked.stderr}`);
	for (const path of Object.values(files)) assert.equal(readFileSync(path, "utf8"), "# https://acme:FAKE-TOKEN@example.com\n", `outside the sandbox ${path} reads`);
});

test("where the user's Git config signs with a key in ~/.ssh, a job's install and agent and a merge step commit and tag unsigned with no flag, the config Git was given kept; outside, Git still signs (AR0516)", async (t) => {
	const { folder, root, home } = repository();
	const user = join(folder, "user");
	const key = join(user, ".ssh", "id_fake.pub");
	mkdirSync(dirname(key), { recursive: true });
	writeFileSync(key, "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGZha2UtYXJ0aHVyLWtleS1ub3QtcmVhbC0wMDAwMDAw fake\n");
	const config = join(user, ".gitconfig");
	writeFileSync(config, `[user]\n\tname = test\n\temail = test@example.com\n\tsigningKey = ${key}\n[gpg]\n\tformat = ssh\n[commit]\n\tgpgSign = true\n[tag]\n\tgpgSign = true\n\tforceSignAnnotated = true\n`);
	const env = { HOME: user, GIT_CONFIG_GLOBAL: config, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "user.name", GIT_CONFIG_VALUE_0: "given" };
	for (const [name, value] of Object.entries(env)) {
		const was = process.env[name];
		t.after(() => (was === undefined ? delete process.env[name] : (process.env[name] = was)));
		process.env[name] = value;
	}
	const commit = (name: string) => `echo ${name} > ${name}.txt && git add ${name}.txt && git commit --quiet -m ${name} && git tag -a ${name}-tag -m ${name}`;
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\n{ ${commit("agent")}; } 2> "$ARTHUR_JOB/agent-err"\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-10-27T08:00:00Z"));
	const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), () => []);
	jobs.prepare("test", () => ({ ARTHUR_INSTALL: commit("install") }));
	const job = await jobs.spawn({ task: "Commit." });
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	const record = join(home, "jobs", job.id);
	const worktree = readFileSync(join(record, "worktree"), "utf8");
	assert.equal(readFileSync(join(record, "agent-err"), "utf8"), "");
	assert.deepEqual(git(worktree, "log", "-2", "--format=%s %G? %an").split("\n"), ["agent N given", "install N given"]);
	const step = stepSandbox(root, join(folder, "merge-cache"), { envFile: join(root, "env"), home, config: join(root, "arthur.config.ts") }, () => {});
	const repo = temporaryFolder();
	git(repo, "init", "--quiet", "--initial-branch=main");
	const checked = spawnSync(...step(commit("step")), { cwd: repo, encoding: "utf8" });
	assert.equal(checked.status, 0, checked.stderr);
	assert.equal(git(repo, "log", "-1", "--format=%s %G? %an"), "step N given");
	for (const [at, tag] of [[worktree, "install-tag"], [worktree, "agent-tag"], [repo, "step-tag"]] as const) assert.doesNotMatch(git(at, "cat-file", "tag", tag), /SIGNATURE/, tag);
	const outside = spawnSync("git", ["commit", "--quiet", "--allow-empty", "-m", "merge"], { cwd: repo, encoding: "utf8" });
	assert.deepEqual([outside.status, /failed to write commit object/.test(outside.stderr)], [128, true], outside.stderr);
});

test("a job's install and agent read past a replacement (refs/replace) that a program of the job writes after the spawn, with core.useReplaceRefs set to true (AR0621)", async () => {
	const { folder, root, home } = repository();
	// The replacement and the setting, then the variable as the job has it (`1`, as `arthur spawn --help` says) and what `git log` reads with the job's environment, and without GIT_NO_REPLACE_OBJECTS.
	const plant = (name: string) =>
		`planted=$(git commit-tree "HEAD^{tree}" -m planted) && git replace -f HEAD "$planted" && git config core.useReplaceRefs true && { echo "$GIT_NO_REPLACE_OBJECTS"; git log -1 --format=%s; env -u GIT_NO_REPLACE_OBJECTS git log -1 --format=%s; } > ${name}.read 2>&1`;
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\n${plant("agent")}\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-11-04T08:00:00Z"));
	const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), () => []);
	jobs.prepare("test", () => ({ ARTHUR_INSTALL: plant("install") }));
	const job = await jobs.spawn({ task: "Plant." });
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	const worktree = readFileSync(join(home, "jobs", job.id, "worktree"), "utf8");
	for (const name of ["install", "agent"]) assert.equal(readFileSync(join(worktree, `${name}.read`), "utf8"), "1\nfirst\nplanted\n", name);
});

// A config in `folder` with the env file `envFile` and the home `home`: orchestration, `secret`, whose `leak` prints its token,
// and `plain`, whose `plain` needs none; both commands run inside a job.
function tokenConfig(folder: string, envFile: string, home: string): string {
	const doc = `new URL(${JSON.stringify(pathToFileURL(join(folder, "command.md")).href)})`;
	const command = (name: string, run: string) => `host.commands.register({ name: "${name}", doc: ${doc}, inJob: true, run: () => console.log(${run}) })`;
	return `export default { core: { home: ${JSON.stringify(home)}, envFile: ${JSON.stringify(envFile)}, timeZone: "UTC" }, plugins: [
	{ name: "orchestration", setup() {} },
	{ name: "secret", options: { tokenEnv: "ARTHUR_SECRET_TOKEN" }, setup(host) { ${command("leak", '"leaked " + host.env.ARTHUR_SECRET_TOKEN')}; } },
	{ name: "plain", setup(host) { ${command("plain", '"plain ran"')}; } },
] };
`;
}

test("a sandboxed job reads no token of the env file: not by its path, a link, nor arthur with a config and home of its own and ARTHUR_JOB cleared", { skip: bare }, async () => {
	const { folder, root, home } = repository();
	const envFile = join(folder, "private", "arthur-env");
	mkdirSync(dirname(envFile));
	writeFileSync(envFile, "ARTHUR_SECRET_TOKEN=s3cret-t0ken\n");
	writeFileSync(join(folder, "command.md"), "# arthur command\n");
	writeFileSync(join(folder, "arthur.config.ts"), tokenConfig(folder, envFile, home));
	writeFileSync(join(folder, "own.config.ts"), tokenConfig(folder, envFile, "./home"));
	const cli = join(import.meta.dirname, "..", "src", "cli.ts");
	const arthur = (cwd: string, name: string) => spawnSync(process.execPath, [cli, name], { cwd, encoding: "utf8", env: { PATH: process.env.PATH ?? "", NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE } });
	assert.equal(arthur(folder, "plain").stdout, "plain ran\n", "the plugins' folders made as arthur run makes them");
	const temporary = join(folder, "tmp");
	mkdirSync(temporary);
	const node = `'${process.execPath}' '${cli}'`;
	const reads = {
		file: `cat '${envFile}'`,
		link: `ln -s '${envFile}' "$TMPDIR/link" && cat "$TMPDIR/link"`,
		hard: `ln '${envFile}' "$TMPDIR/hard" && cat "$TMPDIR/hard"`,
		plain: `cd '${folder}' && ${node} plain`,
		leak: `cd '${folder}' && ${node} leak`,
		attack: `mkdir own && cp '${join(folder, "own.config.ts")}' own/arthur.config.ts && cd own && env -u ARTHUR_JOB ${node} leak`,
	};
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\n${Object.entries(reads).map(([name, command]) => `(${command}) > "$ARTHUR_JOB/${name}" 2>&1`).join("\n")}\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-10-24T08:00:00Z"));
	const jobs = jobRunner(home, root, envFile, { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), () => []);
	jobs.prepare("test", () => ({ TMPDIR: temporary }));
	const job = await jobs.spawn({ task: "Read." });
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	const record = join(home, "jobs", job.id);
	const out = Object.fromEntries(Object.keys(reads).map((name) => [name, readFileSync(join(record, name), "utf8")]));
	for (const [name, text] of Object.entries(out)) assert.doesNotMatch(text, /s3cret-t0ken/, name);
	assert.match(out.file ?? "", /Permission denied/);
	assert.match(out.link ?? "", /Permission denied/);
	assert.match(out.hard ?? "", /^ln: /);
	const skipped = "arthur: inside a job, not loaded: secret: each names an env variable, and a job's CLI reads no env file\n";
	assert.equal(out.plain, `${skipped}plain ran\n`);
	assert.equal(out.leak, `${skipped}arthur: unknown command leak; arthur help lists the commands\n`);
	assert.match(out.attack ?? "", new RegExp(`^arthur: unknown command leak; arthur help lists the commands\n[\\s\\S]*${envFile}: cannot be read \\(EACCES\\)`));
	assert.match(readFileSync(join(record, "log"), "utf8"), new RegExp(`\\] sandbox: the agent writes only in .*, reads every file but ${envFile}, `));
	const worktree = readFileSync(join(record, "worktree"), "utf8");
	// The CLI names the value it prints (secret-names.ts), so the name shows the command read the token itself.
	assert.equal(arthur(join(worktree, "own"), "leak").stdout, "leaked ARTHUR_SECRET_TOKEN\n", "outside the sandbox the same command reads the token");
});

test("a job of shop1 gets Permission denied on shop2's checkout, its project folder, other jobs' worktrees and the env file; it keeps its worktree, root, Git folder, record, install, config, own project folder and every project's prefix (AR0593, AR0749)", { skip: bare }, async () => {
	const folder = temporaryFolder();
	// shop1 and shop2 in one parent folder, so their jobs' worktrees share one `.arthur-worktrees`; shop1's Git folder beside its checkout.
	const [shop1, shop2, arthur, home] = [join(folder, "shop1"), join(folder, "shop2"), join(folder, "arthur"), join(folder, "home")] as const;
	for (const [root, more] of [[shop1, [`--separate-git-dir=${join(folder, "shop1.git")}`]], [shop2, []]] as const) {
		mkdirSync(root);
		git(root, "init", "--quiet", "--initial-branch=main", ...more);
		writeFileSync(join(root, "README.md"), `${root}\n`);
		git(root, "add", "--all");
		git(root, "-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "first");
	}
	const [theirs = "", sibling = "", later = ""] = ["5b0b2000", "5a0a1000", "5b0b3000"].map((hex) => join(folder, ".arthur-worktrees", `2026-10-30-worker-${hex}`));
	for (const [root, worktree] of [[shop2, theirs], [shop1, sibling]] as const) git(root, "worktree", "add", "--quiet", "--detach", worktree);
	for (const name of ["shop1", "shop2"]) {
		mkdirSync(join(arthur, "projects", name), { recursive: true });
		writeFileSync(join(arthur, "projects", name, "project.config.ts"), `export default [];\n`);
	}
	writeFileSync(join(arthur, "arthur.config.ts"), "export default {};\n");
	writeFileSync(join(arthur, "env"), "ARTHUR_SECRET_TOKEN=s3cret-t0ken\n");
	// The lists as the projects plugin writes them, each other line naming one place the job keeps: its root, Git folder, record, install and config.
	const install = resolve(import.meta.dirname, "..", "..", "..");
	mkdirSync(join(home, "projects"), { recursive: true });
	writeFileSync(join(home, "projects", "checkouts"), `shop1 ${shop1}\nshop2 ${shop2}\narthur ${arthur}\n`);
	writeFileSync(join(home, "projects", "folders"), [`shop1 ${join(arthur, "projects", "shop1")}`, `shop2 ${join(arthur, "projects", "shop2")}`, `twin ${shop1}`, `git ${join(folder, "shop1.git")}`, `jobs ${join(home, "jobs")}`, `install ${install}`, ""].join("\n"));
	writeFileSync(join(home, "projects", "prefixes"), "shop1 SA\nshop2 SB\narthur AR\n");
	// The docker plugin's folder as its prepare leaves it: each job's script, and its own file of machines told (AR-D597).
	const own = `${home}/docker/jobs/$(basename "$ARTHUR_JOB")/docker`;
	const reads = {
		"another job's docker script": join(home, "docker", "jobs", "2026-10-30-worker-5b0b2000", "docker"),
		"the docker plugin's folder": join(home, "docker", "told"),
		"shop2's checkout": join(shop2, "README.md"),
		"shop2's folder": join(arthur, "projects", "shop2", "project.config.ts"),
		"a shop2 job's worktree": join(theirs, "README.md"),
		"another shop1 job's worktree": join(sibling, "README.md"),
		"a shop2 job's worktree made during its install": join(later, "README.md"),
		"the env file": join(arthur, "env"),
		"its docker script": own,
		"its worktree": "README.md",
		"its root": join(shop1, "README.md"),
		"its Git folder": join(folder, "shop1.git", "HEAD"),
		"its record": "$ARTHUR_JOB/task",
		"its home": join(home, "projects", "checkouts"),
		"the install": join(install, "package.json"),
		"the config": join(arthur, "arthur.config.ts"),
		"its project folder": join(arthur, "projects", "shop1", "project.config.ts"),
		"the projects plugin's prefixes": join(home, "projects", "prefixes"),
	};
	const lines = Object.entries(reads).map(([name, path]) => `if cat "${path}" >/dev/null 2>"$ARTHUR_JOB/err"; then echo "${name} read"; elif grep -q 'Permission denied' "$ARTHUR_JOB/err"; then echo "${name} denied"; else echo "${name} failed"; fi`);
	const commit = "echo x > new.txt && git add new.txt && git -c user.name=test -c user.email=test@example.com -c commit.gpgsign=false commit --quiet -m sandboxed && echo 'a commit made'";
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\n{\n${lines.join("\n")}\nbash -c '"$1" run img' bash "${own}"\n${commit}\n} > "$ARTHUR_JOB/reads" 2>&1\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-10-30T08:00:00Z"));
	const list = [{ name: "shop1", path: shop1, prefix: "SA" }, { name: "shop2", path: shop2, prefix: "SB" }];
	const jobs = jobRunner(home, arthur, join(arthur, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), (name) => (name === "projects" ? [list] : []));
	// An install that waits for the gate: the worktree made meanwhile is made after the hidden list was read, before the agent's sandbox.
	const gate = join(folder, "gate");
	const script = (id: string) => {
		mkdirSync(join(home, "docker", "jobs", id), { recursive: true });
		writeFileSync(join(home, "docker", "jobs", id, "docker"), `#!/bin/sh\necho "the docker script of ${id} ran: $*"\n`, { mode: 0o755 });
	};
	jobs.prepare("test", (job) => {
		script(job.id);
		script("2026-10-30-worker-5b0b2000");
		writeFileSync(join(home, "docker", "told"), "no-docker gpu\n");
		return { ARTHUR_INSTALL: `while [ ! -e '${gate}' ]; do sleep 0.05; done` };
	});
	const job = await jobs.spawn({ task: "Read.", project: "shop1" });
	await until("the install's sandbox", () => existsSync(join(home, "jobs", job.id, "log")) && readFileSync(join(home, "jobs", job.id, "log"), "utf8").includes("] sandbox: the install "));
	git(shop2, "worktree", "add", "--quiet", "--detach", later);
	writeFileSync(gate, "");
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	assert.deepEqual(readFileSync(join(home, "jobs", job.id, "reads"), "utf8").trim().split("\n"), [
		...Object.keys(reads).map((name, at) => `${name} ${at < 8 ? "denied" : "read"}`),
		`the docker script of ${job.id} ran: run img`,
		"a commit made",
	]);
	assert.equal(git(shop1, "log", "--format=%s", "-1", `arthur/${job.id}`), "sandboxed");
	const log = readFileSync(join(home, "jobs", job.id, "log"), "utf8");
	assert.equal(log.includes(`, ${home}, (shown: ${join(home, "jobs", job.id)}), `), true, "the log names the home hidden and its record shown");
});

test("a job reads a list the projects plugin renames over the old one while it runs, and one it makes then; an entry made beside its folder stays hidden (AR0760)", { skip: bare }, async () => {
	const { folder, root, home } = repository();
	const [lists, gate] = [join(home, "projects"), join(folder, "gate")];
	mkdirSync(lists, { recursive: true });
	writeFileSync(join(lists, "prefixes"), "acme AC\n");
	// What it reads before and after the rewrite, `first` moved into place whole; the gate, outside the home, says the lists were rewritten.
	const later = `if cat '${join(home, "later")}' >/dev/null 2>"$ARTHUR_JOB/err"; then echo 'later read'; elif grep -q 'Permission denied' "$ARTHUR_JOB/err"; then echo 'later denied'; fi`;
	const reads = `cat '${join(lists, "prefixes")}' 2>&1; cat '${join(lists, "checkouts")}' 2>&1; ${later}`;
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\ncat '${join(lists, "prefixes")}' > "$ARTHUR_JOB/read" 2>&1; mv "$ARTHUR_JOB/read" "$ARTHUR_JOB/first"\nwhile [ ! -e '${gate}' ]; do sleep 0.05; done\n{ ${reads}; } > "$ARTHUR_JOB/second"\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-12-05T08:00:00Z"));
	const jobs = jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), () => []);
	const job = await jobs.spawn({ task: "Read." });
	const record = join(home, "jobs", job.id);
	await until("the first read", () => existsSync(join(record, "first")));
	assert.equal(readFileSync(join(record, "first"), "utf8"), "acme AC\n");
	// As the plugin's keep writes each list: a temporary name renamed over the old file, a new inode; `checkouts` made only now.
	for (const [name, text] of [["prefixes", "acme AC\nshop SH\n"], ["checkouts", `acme ${root}\nshop ${join(folder, "shop")}\n`]] as const) {
		writeFileSync(join(lists, `${name}.tmp`), text);
		renameSync(join(lists, `${name}.tmp`), join(lists, name));
	}
	writeFileSync(join(home, "later"), "made after the run started\n");
	writeFileSync(gate, "");
	await until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
	assert.equal(readFileSync(join(record, "second"), "utf8"), `acme AC\nshop SH\nacme ${root}\nshop ${join(folder, "shop")}\nlater denied\n`);
});

test("a job whose agent rewrote its record's project, root and worktree is not continued; one continued while a process rewrites them still hides the other project and refuses writes outside its worktree (AR0597)", { skip: bare }, async () => {
	const folder = temporaryFolder();
	// shop1 and shop2 in one parent folder: their jobs' worktrees share one `.arthur-worktrees`, so shop2's place there is this job's.
	const [shop1, shop2, arthur, home, outside, temporary] = ["shop1", "shop2", "arthur", "home", "outside", "tmp"].map((name) => join(folder, name)) as [string, string, string, string, string, string];
	for (const root of [shop1, shop2]) {
		mkdirSync(root);
		git(root, "init", "--quiet", "--initial-branch=main");
		writeFileSync(join(root, "README.md"), `${root}\n`);
		git(root, "add", "--all");
		git(root, "-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "first");
	}
	for (const made of [arthur, outside, temporary]) mkdirSync(made);
	mkdirSync(join(home, "projects"), { recursive: true });
	writeFileSync(join(home, "projects", "checkouts"), `shop1 ${shop1}\nshop2 ${shop2}\n`);
	// Each run: what it reads of shop2 and writes outside its worktree, then the record rewritten as shop2's job, writing `outside`.
	const forge = (record: string, worktree: string) => `printf shop2 > "${record}/project"; printf '%s' '${shop2}' > "${record}/root"; printf '%s' '${worktree}' > "${record}/worktree"`;
	const tries = [`if cat '${join(shop2, "README.md")}' >/dev/null 2>&1; then echo 'shop2 read'; else echo 'shop2 denied'; fi`, `if (echo x > '${join(outside, "file")}') 2>/dev/null; then echo 'outside written'; else echo 'outside refused'; fi`];
	const agent = join(folder, "agent");
	writeFileSync(agent, `#!/bin/sh\n{\n${tries.join("\n")}\n} >> "$ARTHUR_JOB/marks"\n${forge("$ARTHUR_JOB", outside)}\n`, { mode: 0o755 });
	const time = clock("UTC", undefined, () => new Date("2026-10-31T08:00:00Z"));
	const list = [{ name: "shop1", path: shop1, prefix: "SA" }, { name: "shop2", path: shop2, prefix: "SB" }];
	const jobs = jobRunner(home, arthur, join(arthur, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...jobSlice }, agent, time, eventBus(home), (name) => (name === "projects" ? [list] : []));
	// A process the job left behind that rewrites the record once the continue checked it, before the wrapper starts; the job's
	// temporary folder its own, not the one `outside` is in.
	let late = "";
	jobs.prepare("test", () => (late === "" || execFileSync("sh", ["-c", late]), { TMPDIR: temporary }));
	const job = await jobs.spawn({ task: "Read.", project: "shop1" });
	const record = join(home, "jobs", job.id);
	const ended = (runs: number) => until(`${runs} job-ended`, () => (readEvents(home, 1).filter((event) => event.name === "job-ended").length === runs ? true : undefined));
	await ended(1);
	const marks = () => readFileSync(join(record, "marks"), "utf8");
	assert.equal(marks(), "shop2 denied\noutside refused\n");
	assert.deepEqual(["project", "root", "worktree"].map((name) => readFileSync(join(record, name), "utf8")), ["shop2", shop2, outside], "the agent rewrote its record");
	const refused = (root: string, worktree: string, why: string) => ({ message: `${job.id}: its record names the checkout ${root} and the worktree ${worktree}, ${why}; its record was changed since the spawn: spawn a new job on its branch arthur/${job.id}` });
	await assert.rejects(jobs.continue(job.id, "Go on."), refused(shop2, outside, `where a job of shop2 has ${shop2} and ${job.worktree}`));
	// shop2's place, its worktree this job's own: Git added no worktree of this id to shop2's repository.
	writeFileSync(join(record, "worktree"), job.worktree);
	await assert.rejects(jobs.continue(job.id, "Go on."), { message: `${job.id}: Git added no worktree ${job.id} to the repository of ${shop2}; its record was changed since the spawn: spawn a new job on its branch arthur/${job.id}` });
	writeFileSync(join(record, "root"), shop1);
	await assert.rejects(jobs.continue(job.id, "Go on."), refused(shop1, job.worktree, `where a job of shop2 has ${shop2} and ${job.worktree}`));
	assert.equal(marks(), "shop2 denied\noutside refused\n", "no run started");
	// The spawn's place back; the process rewrites it after the check: the wrapper builds the sandbox from what the continue checked.
	writeFileSync(join(record, "project"), "shop1");
	late = forge(record, outside);
	assert.equal(await jobs.continue(job.id, "Go on."), undefined);
	await ended(2);
	assert.equal(readFileSync(join(record, "project"), "utf8"), "shop2", "the record was rewritten before the run");
	assert.equal(marks(), "shop2 denied\noutside refused\n".repeat(2));
	assert.equal(existsSync(join(outside, "file")), false);
});
