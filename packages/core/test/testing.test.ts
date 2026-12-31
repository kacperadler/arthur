import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { homedir, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import type { Plugin } from "@arthur/core/plugin";
import { fakeAgent, fakeHost, gitRepository, temporaryFolder, until } from "@arthur/core/testing";

// A plugin as a later one will be: it provides one name and calls another in its setup.
const schedule = (options: { readonly at: string }): Plugin => ({
	name: "schedule",
	options,
	setup(host) {
		host.provide("schedule.register", (id: string) => `${id} at ${options.at}`);
		host.call("jobs.place", "AR1");
		host.collect("prompt", "worker");
	},
});

test("the fake host records what a plugin provides and calls, and lets the test drive both sides", async () => {
	const fake = fakeHost({ name: "schedule", options: { at: "08:00" }, env: { ARTHUR_SCHEDULE_TOKEN: "t" } });
	fake.provide("jobs.place", (job: string) => `local for ${job}`);
	await fake.setup(schedule({ at: "08:00" }));
	assert.deepEqual(fake.provided, ["schedule.register"]);
	assert.deepEqual(fake.calls, [
		{ kind: "call", name: "jobs.place", args: ["AR1"] },
		{ kind: "collect", name: "prompt", args: ["worker"] },
	]);
	assert.equal(fake.call("schedule.register", "audit"), "audit at 08:00");
	assert.deepEqual(fake.collect("schedule.register", "retro"), ["retro at 08:00"]);
	assert.deepEqual(fake.host.options, { at: "08:00" });
	assert.deepEqual(fake.host.env, { ARTHUR_SCHEDULE_TOKEN: "t" });
	assert.equal(fake.host.name, "schedule");
});

test("the fake host's folder is the plugin's own, empty, inside the kit's temporary folder", () => {
	const one = fakeHost({ name: "telegram" });
	const two = fakeHost({ name: "telegram" });
	assert.ok(existsSync(one.host.folder));
	assert.equal(one.host.folder.split("/").at(-1), "telegram");
	assert.notEqual(one.host.folder, two.host.folder);
	assert.ok(!relative(tmpdir(), one.host.folder).startsWith(".."), one.host.folder);
});

test("the fake host refuses a call nobody provides, naming the plugin, as the real host does", async () => {
	const fake = fakeHost({ name: "schedule", options: { at: "08:00" } });
	await assert.rejects(fake.setup(schedule({ at: "08:00" })), {
		message: 'plugin schedule: call("jobs.place"): no plugin provides it',
	});
	assert.throws(() => fake.call("health"), { message: 'plugin test: call("health"): no plugin provides it' });
});

test("the fake host's clock stands still, UTC at 2026-01-01T00:00:00Z unless given, until the test moves it", () => {
	const plain = fakeHost({ name: "schedule" });
	assert.equal(plain.host.clock.timeZone, "UTC");
	assert.equal(plain.host.clock.now().toISOString(), "2026-01-01T00:00:00.000Z");
	assert.equal(plain.host.clock.isQuiet(), false);
	const start = new Date("2026-07-01T21:00:00+02:00");
	const fake = fakeHost({ name: "telegram", timeZone: "Europe/Warsaw", quietHours: { from: "22:00", to: "07:30" }, now: start });
	const { clock } = fake.host;
	assert.equal(clock.now().toISOString(), start.toISOString());
	assert.equal(clock.isQuiet(), false);
	assert.equal(clock.next("22:00").toISOString(), "2026-07-01T20:00:00.000Z");
	fake.setNow(new Date("2026-07-01T22:00:00+02:00"));
	assert.equal(clock.now().toISOString(), "2026-07-01T20:00:00.000Z");
	assert.equal(clock.isQuiet(), true);
	assert.equal(clock.next("22:00").toISOString(), "2026-07-02T20:00:00.000Z");
	assert.deepEqual(clock.local(), { date: "2026-07-01", time: "22:00", day: "wed" });
	assert.equal(plain.host.clock.now().toISOString(), "2026-01-01T00:00:00.000Z", "each fake host has its own clock");
});

test("the fake host delivers the test's events to the plugin and lists what the plugin emitted, nested ones in their order", () => {
	const fake = fakeHost({ name: "delivery" });
	fake.host.events.on("review-ended", (event) => {
		fake.host.events.emit("ticket-moved", { id: event.data, to: "done" });
		fake.host.events.emit("merge-due", { id: event.data });
	});
	fake.host.events.on("ticket-moved", (event) => void fake.host.events.emit("changelog-due", event.seq));
	assert.equal(fake.emit("review-ended", "AR1").plugin, "test");
	assert.deepEqual(
		fake.emitted.map(({ seq, plugin, name, data }) => ({ seq, plugin, name, data })),
		[
			{ seq: 2, plugin: "delivery", name: "ticket-moved", data: { id: "AR1", to: "done" } },
			{ seq: 3, plugin: "delivery", name: "merge-due", data: { id: "AR1" } },
			{ seq: 4, plugin: "delivery", name: "changelog-due", data: 2 },
		],
	);
});

test("the fake host stamps who acted as the real host does: what a plugin or the test provides as actor, else the terminal", () => {
	const fake = fakeHost({ name: "delivery" });
	const terminal = fake.emit("review-ended", "AR1").by?.actor;
	let session: string | undefined = "agent:shop";
	fake.provide("actor", () => (session === undefined ? undefined : { actor: session }));
	const inside = fake.emit("review-ended", "AR2").by;
	session = undefined;
	assert.match(terminal ?? "", /^user:terminal:/);
	assert.deepEqual([inside, fake.emit("review-ended", "AR3").by?.actor], [{ actor: "agent:shop" }, terminal]);
});

// A plugin as delivery will be: it owns the read-only kind `review` and its role, and places a file in each new worktree.
const reviewer = pathToFileURL(join(temporaryFolder(), "reviewer.md"));
writeFileSync(reviewer, "# Reviewer\n\nJudge the branch.\n");
const delivery: Plugin = {
	name: "delivery",
	setup(host) {
		host.jobs.registerRole({ name: "reviewer", file: reviewer, criteria: ["review"] });
		host.jobs.registerKind({ name: "review", readOnly: true, role: "reviewer" });
		host.jobs.beforeSpawn((spawn) => (spawn.kind === "worker" ? "delivery spawns reviews only" : undefined));
		host.jobs.prepare((job) => writeFileSync(join(job.worktree, "REVIEW"), job.id));
	},
};

test("the fake host records the kinds and roles a plugin registers and spawns on the test's repository with its checks, steps and prompt", async () => {
	const root = gitRepository({}, join(temporaryFolder(), "acme"));
	const fake = fakeHost({ name: "delivery", root });
	await fake.setup(delivery);
	assert.deepEqual(fake.kinds, [{ name: "review", readOnly: true, role: "reviewer" }]);
	assert.deepEqual(fake.roles, [{ name: "reviewer", file: reviewer, criteria: ["review"] }]);
	fake.provide("prompt", (role: string) => `Commit rules for the ${role}.`);
	await assert.rejects(fake.host.jobs.spawn({ task: "Build." }), { message: "refused by delivery: delivery spawns reviews only" });
	const job = await fake.host.jobs.spawn({ task: "Review.", kind: "review" });
	assert.match(job.id, /^2026-01-01-review-[0-9a-f]{8}$/);
	assert.equal(readFileSync(join(job.worktree, "REVIEW"), "utf8"), job.id);
	assert.deepEqual(job.warnings, ["criteria file .agents/arthur/criteria/review.md is missing; the reviewer goes without it"]);
	const prompt = readFileSync(join(dirname(fake.host.folder), "jobs", job.id, "prompt"), "utf8");
	assert.match(prompt, /^# Reviewer\n\nJudge the branch.\n\n## Every job\n\n[^]*\n\nCommit rules for the reviewer.\n$/);
	assert.equal(readFileSync(join(dirname(fake.host.folder), "jobs", job.id, "task"), "utf8"), "Review.");
	// A plugin's cleanup hook runs as that plugin, named in the prune's line, once the job ended; the read-only
	// checkout goes with its untracked REVIEW file, nothing in it being work to keep (AR0787).
	fake.host.jobs.cleanup((each) => `${each.id} cleaned on ${each.machine}`);
	await until("the review's end", () => fake.host.jobs.list().find((each) => each.id === job.id)?.state === "ended");
	const [line = ""] = await fake.host.jobs.prune([job.id]);
	assert.equal(line, `${job.id}: delivery: ${job.id} cleaned on local; worktree ${job.worktree} removed; record deleted`);
	const alone = fakeHost({ name: "delivery" });
	await assert.rejects(alone.host.jobs.spawn({ task: "Review." }), { message: /is not in a Git repository/ });
});

// The repository `acme` (prefix AC) with one committed ticket AC0001 in `status`, and the fake host on it with its project list.
function acme(status: string) {
	const ticket = "spec/features/AC0001-one/ticket.md";
	const list = JSON.stringify([{ id: "AC0001", title: "One", status, path: ticket, updated: "2026-01-01T00:00:00Z" }]);
	const root = gitRepository({ [ticket]: "# AC0001\n", "spec/build.json": list }, join(temporaryFolder(), "acme"));
	const board = join(root, "spec/build.json");
	const fake = fakeHost({ name: "delivery", root });
	fake.provide("projects", () => [{ name: "acme", path: root, prefix: "AC" }]);
	return { root, ticket, fake, status: () => JSON.parse(readFileSync(board, "utf8"))[0].status };
}

test("on the fake host, as in a real load, a worker's start moves its planned ticket to in-progress; a read-only kind's moves nothing", async () => {
	const { ticket, fake, status } = acme("planned");
	fake.host.jobs.registerRole({ name: "reviewer", file: reviewer, criteria: [] });
	fake.host.jobs.registerKind({ name: "review", readOnly: true, role: "reviewer" });
	await fake.host.jobs.spawn({ task: `Ticket: ${ticket}. Review it.`, kind: "review" });
	assert.equal(status(), "planned");
	await fake.host.jobs.spawn({ task: `Ticket: ${ticket}. Build it.` });
	assert.equal(status(), "in-progress");
	const moves = fake.host.events.read(1).filter((event) => event.name === "ticket-moved");
	assert.deepEqual(moves.map(({ plugin, data }) => [plugin, data]), [["core", { id: "AC0001", project: "acme", from: "planned", to: "in-progress" }]]);
	assert.deepEqual(fake.emitted, [], "the core's move is not the plugin's event");
});

test("on the fake host, as in a real load, a worker on a ticket that cannot move to in-progress is refused before anything exists", async () => {
	const { root, ticket, fake, status } = acme("planning");
	await assert.rejects(fake.host.jobs.spawn({ task: `Ticket: ${ticket}. Build it.` }), {
		message: "refused by core: AC0001 is planning, which cannot move to in-progress; a worker starts on a ticket that is planned, in-progress, review, done",
	});
	const records = join(dirname(fake.host.folder), "jobs");
	assert.deepEqual(existsSync(records) ? readdirSync(records) : [], []);
	assert.doesNotMatch(execFileSync("git", ["-C", root, "branch", "--list"], { encoding: "utf8" }), /arthur\//);
	assert.equal(execFileSync("git", ["-C", root, "worktree", "list"], { encoding: "utf8" }).trim().split("\n").length, 1);
	assert.deepEqual(fake.host.events.read(1), []);
	assert.equal(status(), "planning");
});

test("on the fake host, as in a real load, a spawn during setup throws and nothing is created; a spawn after setup goes on", async () => {
	const { root, ticket, fake, status } = acme("planned");
	const eager: Plugin = { name: "delivery", setup: (host) => void host.jobs.spawn({ task: `Ticket: ${ticket}. Build it.` }) };
	await assert.rejects(fake.setup(eager), { message: "delivery: spawn during setup; start jobs from start() or later" });
	const records = join(dirname(fake.host.folder), "jobs");
	assert.deepEqual(existsSync(records) ? readdirSync(records) : [], []);
	assert.equal(execFileSync("git", ["-C", root, "worktree", "list"], { encoding: "utf8" }).trim().split("\n").length, 1);
	assert.deepEqual(fake.host.events.read(1), []);
	assert.equal(status(), "planned");
	await fake.host.jobs.spawn({ task: `Ticket: ${ticket}. Build it.` });
	assert.equal(status(), "in-progress");
});

test("on the fake host, as in a real load, a plugin's own job-started handler runs before the core moves the ticket", async () => {
	const { ticket, fake, status } = acme("planned");
	const seen: (string | undefined)[] = [];
	const watcher: Plugin = {
		name: "delivery",
		setup(host) {
			host.events.on("job-started", () => void seen.push(host.board.get("AC0001")?.status));
		},
	};
	await fake.setup(watcher);
	await fake.host.jobs.spawn({ task: `Ticket: ${ticket}. Build it.` });
	assert.deepEqual(seen, ["planned"]);
	assert.equal(status(), "in-progress");
});

// A child process loads the kit with live-looking variables, prints what it sees, and exits as the script says.
function child(script: string): { readonly seen: { arthur: [string, string][]; tmux: string | null; replace: string | null; folder: string; slice: string }; readonly status: number | null } {
	const kit = import.meta.resolve("@arthur/core/testing");
	const code = `const { jobSlice, temporaryFolder } = await import(${JSON.stringify(kit)});
		const folder = temporaryFolder();
		console.log(JSON.stringify({ arthur: Object.entries(process.env).filter(([key]) => key.startsWith("ARTHUR_")), tmux: process.env.TMUX ?? process.env.TMUX_PANE ?? null, replace: process.env.GIT_NO_REPLACE_OBJECTS ?? null, folder, socketDir: process.env.TMUX_TMPDIR, slice: jobSlice.slice }));
		${script}`;
	// GIT_NO_REPLACE_OBJECTS as a job's environment sets it (AR0621): a test that reads a replacement on purpose would read past it.
	const env = { ...process.env, ARTHUR_TELEGRAM_BOT_TOKEN: "live-token", ARTHUR_HOME: "/live/.arthur", ARTHUR_JOB_SLICE: "live-slice", TMUX: "/tmp/tmux-1000/default,1,0", TMUX_PANE: "%1", GIT_NO_REPLACE_OBJECTS: "1" };
	const run = spawnSync(process.execPath, ["--input-type=module", "-e", code], { env, encoding: "utf8" });
	const seen = JSON.parse(run.stdout.trim()) as { arthur: [string, string][]; tmux: string | null; replace: string | null; folder: string; socketDir: string; slice: string };
	assert.equal(dirname(dirname(seen.folder)), seen.socketDir, "tmux's default socket lives in the kit's folder");
	return { seen, status: run.status };
}

test("until returns the first value other than undefined and false, 0, an empty string and null included, and fails naming what past its deadline", async () => {
	for (const value of [0, "", null, true]) {
		const answers: unknown[] = [undefined, false, value];
		assert.equal(await until("a value", () => answers.shift()), value);
	}
	// The deadline is real time: it is what until measures.
	const started = Date.now();
	let asked = 0;
	await assert.rejects(until("the never", () => (asked++, false), { deadlineMs: 200 }), { message: "waited 0.2 s for the never" });
	assert.ok(Date.now() - started >= 200, `failed after ${Date.now() - started} ms`);
	assert.ok(asked > 2, `asked ${asked} times`);
	// At a deadline of 0 it asks once more at most, after its first wait, never later.
	let once = 0;
	await assert.rejects(until("nothing", () => (once++, false), { deadlineMs: 0 }), { message: "waited 0 s for nothing" });
	assert.ok(once <= 2, `asked ${once} times`);
});

test("until waits on the real clock while the test mocks timers and Date: it goes on and its deadline passes", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
	// Gives up asking after 100, so a deadline on the mocked Date fails here instead of waiting for ever.
	let asked = 0;
	await assert.rejects(until("the never", () => ++asked > 100, { deadlineMs: 100 }), { message: "waited 0.1 s for the never" });
});

test("the kit clears every ARTHUR_ and tmux variable and GIT_NO_REPLACE_OBJECTS but names its own job slice in ARTHUR_JOB_SLICE, and removes its folders when the process exits, passed or failed", () => {
	for (const script of ["", "process.exitCode = 1;", 'throw new Error("a failed test");']) {
		const { seen, status } = child(script);
		assert.match(seen.slice, /^arthur_test_[0-9a-f]{8}$/);
		assert.deepEqual(seen.arthur, [["ARTHUR_JOB_SLICE", seen.slice]]);
		assert.deepEqual([seen.tmux, seen.replace], [null, null]);
		assert.equal(existsSync(seen.folder), false, `${seen.folder} is left after: ${script || "a pass"}`);
		assert.equal(status, script === "" ? 0 : 1);
	}
});

// A process that loads the kit with `temp` as its TMPDIR, outside this test runner.
const kitRun = (temp: string, args: readonly string[]) =>
	spawnSync(process.execPath, ["--import", import.meta.resolve("@arthur/core/testing"), ...args], { env: { ...process.env, NODE_TEST_CONTEXT: undefined, TMPDIR: temp }, encoding: "utf8" });

test("a run SIGKILL ended leaves its root with closed folders in it; the next test file's process, failed or not, removes it, never a live process's or another name's", { skip: process.getuid?.() === 0 && "root removes anything" }, () => {
	const temp = temporaryFolder();
	// Two closed folders as a test can leave them: `a` chmod 0 around `b`, chmod 500 around a file.
	const code = `const { temporaryFolder } = await import(${JSON.stringify(import.meta.resolve("@arthur/core/testing"))});
		const { chmodSync, mkdirSync, writeFileSync } = await import("node:fs");
		const a = temporaryFolder() + "/a";
		mkdirSync(a + "/b", { recursive: true });
		writeFileSync(a + "/b/file", "x");
		chmodSync(a + "/b", 0o500);
		chmodSync(a, 0);
		process.kill(process.pid, "SIGKILL");`;
	const killed = kitRun(temp, ["--input-type=module", "-e", code]);
	assert.equal(killed.signal, "SIGKILL", killed.stderr);
	const left = readdirSync(temp);
	assert.match(left.join(" "), new RegExp(`^arthur-test-${killed.pid}-[A-Za-z0-9]{6}$`), "the killed run's root is left");
	// Pid 1 is another user's (root's), which this one may not signal: it runs. A gone run's root of each kind of letter goes too.
	const kept = [`arthur-test-${process.pid}-abcdef`, "arthur-test-1-abcdef", "arthur-test-abcdef", `arthur-test-${killed.pid}-abc`];
	for (const name of [...kept, `arthur-test-${killed.pid}-aB9dEf/inside`]) mkdirSync(join(temp, name), { recursive: true });
	// node --test's runner loads no kit; the failing file's process does, as each one of npm test does, and its exit opens the folder it closed.
	const failing = join(temporaryFolder(), "failing.test.ts");
	const closes = 'import { chmodSync, mkdirSync } from "node:fs";\nimport { tmpdir } from "node:os";\nmkdirSync(tmpdir() + "/closed/inside", { recursive: true });\nchmodSync(tmpdir() + "/closed", 0);\n';
	writeFileSync(failing, `${closes}import { test } from "node:test";\ntest("fails", () => { throw new Error("a failed test"); });\n`);
	assert.equal(kitRun(temp, ["--test", failing]).status, 1);
	assert.deepEqual(readdirSync(temp).sort(), [...kept].sort(), "only the gone run's root is removed, and the failed run's own");
});

test("a gone run's root the kit cannot take, a folder of this process's pid in its name's place, is kept with a line and nothing else is removed", () => {
	const temp = temporaryFolder();
	const gone = spawnSync("true").pid;
	mkdirSync(join(temp, `arthur-test-${gone}-zzzzzz`, "inside"), { recursive: true });
	// `exec` keeps the shell's pid, which names the folder in the way.
	const kit = import.meta.resolve("@arthur/core/testing");
	const run = spawnSync("sh", ["-c", 'mkdir -p "$1/arthur-test-$$-zzzzzz/inside" && exec "$0" --import "$2" -e ""', process.execPath, temp, kit], { env: { ...process.env, NODE_TEST_CONTEXT: undefined, TMPDIR: temp }, encoding: "utf8" });
	assert.equal(run.status, 0, run.stderr);
	assert.match(run.stderr, new RegExp(`^test kit: kept ${join(temp, `arthur-test-${gone}-zzzzzz`)}: (ENOTEMPTY|EEXIST)`));
	assert.deepEqual(readdirSync(temp).sort(), [`arthur-test-${gone}-zzzzzz`, `arthur-test-${run.pid}-zzzzzz`].sort());
	assert.deepEqual([readdirSync(join(temp, `arthur-test-${gone}-zzzzzz`)), readdirSync(join(temp, `arthur-test-${run.pid}-zzzzzz`))], [["inside"], ["inside"]]);
});

test("the kit's job slice is not Arthur's, and is stopped with what runs in it and its limits removed when the process exits", { skip: spawnSync("systemctl", ["--user", "show-environment"]).status !== 0 && "no systemd user manager" }, () => {
	const kit = import.meta.resolve("@arthur/core/testing");
	const show = (slice: string) => execFileSync("systemctl", ["--user", "show", `${slice}.slice`, "-p", "ActiveState", "-p", "DropInPaths"], { encoding: "utf8" });
	const code = `const { jobSlice } = await import(${JSON.stringify(kit)});
		const { execFileSync } = await import("node:child_process");
		const unit = jobSlice.slice + ".slice";
		execFileSync("systemctl", ["--user", "set-property", "--runtime", unit, "MemoryMax=1G"]);
		execFileSync("systemd-run", ["--user", "--quiet", "--collect", "--slice=" + unit, "sleep", "300"]);
		console.log(JSON.stringify({ slice: jobSlice.slice, before: execFileSync("systemctl", ["--user", "show", unit, "-p", "ActiveState", "-p", "DropInPaths"], { encoding: "utf8" }) }));`;
	const run = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
	assert.equal(run.status, 0, run.stderr);
	const { slice, before } = JSON.parse(run.stdout) as { readonly slice: string; readonly before: string };
	assert.match(slice, /^arthur_test_[0-9a-f]{8}$/);
	assert.match(before, /^ActiveState=active\nDropInPaths=\S+MemoryMax\.conf\n$/);
	assert.equal(show(slice), "ActiveState=inactive\nDropInPaths=\n");
});

const SYSTEMD = spawnSync("systemctl", ["--user", "show-environment"]).status === 0;

// A child that loads the kit, makes a folder of the kit's and one in `tmpdir()`, starts its slice where systemd runs, runs `script`, prints what
// it made, and waits until `signal` ends it; returns what it printed, the folders, and how it ended.
async function signalled(signal: NodeJS.Signals, script = "") {
	const kit = import.meta.resolve("@arthur/core/testing");
	const code = `const { jobSlice, temporaryFolder } = await import(${JSON.stringify(kit)});
		const { execFileSync } = await import("node:child_process"), { mkdtempSync } = await import("node:fs"), { tmpdir } = await import("node:os"), { join } = await import("node:path");
		if (${SYSTEMD}) execFileSync("systemd-run", ["--user", "--quiet", "--collect", "--slice=" + jobSlice.slice + ".slice", "sleep", "300"]);
		${script}
		console.log(JSON.stringify({ folder: temporaryFolder(), scratch: mkdtempSync(join(tmpdir(), "scratch-")), slice: jobSlice.slice }));
		setInterval(() => {}, 2 ** 30);`;
	const run = spawn(process.execPath, ["--input-type=module", "-e", code], { stdio: ["ignore", "pipe", "inherit"] });
	let out = "";
	run.stdout.setEncoding("utf8").on("data", (chunk: string) => (out += chunk));
	const closed = once(run, "close") as Promise<[number | null, NodeJS.Signals | null]>;
	while (!out.includes("\n") && run.exitCode === null) await Promise.race([once(run.stdout, "data"), closed]);
	const made = JSON.parse(out.split("\n")[0] ?? "") as { readonly folder: string; readonly scratch: string; readonly slice: string };
	run.kill(signal);
	const [status, killed] = await closed;
	return { ...made, root: dirname(dirname(made.folder)), out, status, killed };
}

test("a child the kit runs in, ended by SIGTERM, SIGINT or SIGHUP, leaves no root, no folder in its TMPDIR and no slice", async () => {
	for (const [signal, number] of [["SIGTERM", 15], ["SIGINT", 2], ["SIGHUP", 1]] as const) {
		const ended = await signalled(signal);
		assert.deepEqual([ended.status, ended.killed], [128 + number, null], `${signal}: the exit cleanup ended it`);
		assert.ok(ended.scratch.startsWith(join(ended.root, "tmp")), `${signal}: ${ended.scratch} is in the kit's TMPDIR`);
		assert.equal(existsSync(ended.root), false, `${signal}: ${ended.root} is left`);
		if (SYSTEMD) assert.equal(execFileSync("systemctl", ["--user", "show", `${ended.slice}.slice`, "-p", "ActiveState"], { encoding: "utf8" }), "ActiveState=inactive\n", `${signal}: the slice runs on`);
	}
});

test("a signal another handler takes is left to it: the kit ends nothing, and cleans up when that handler exits", async () => {
	const ended = await signalled("SIGTERM", 'process.on("SIGTERM", () => { console.log("own handler"); process.exit(0); });');
	assert.deepEqual([ended.status, ended.killed, ended.out.endsWith("own handler\n")], [0, null, true]);
	assert.equal(existsSync(ended.root), false, `${ended.root} is left`);
});

test("under the kit, HOME and TMPDIR are folders of its own, git commits as its own identity, not the user's, and a commit starts no git maintenance", () => {
	const root = dirname(dirname(temporaryFolder()));
	assert.deepEqual([homedir(), tmpdir()], [join(root, "home"), join(root, "tmp")]);
	const repository = temporaryFolder();
	for (const args of [["init", "--quiet"], ["commit", "--quiet", "--allow-empty", "-m", "first"]]) execFileSync("git", ["-C", repository, ...args]);
	assert.equal(execFileSync("git", ["-C", repository, "log", "-1", "--format=%an <%ae> %cn <%ce>"], { encoding: "utf8" }), "test <test@example.com> test <test@example.com>\n");
	// GIT_TRACE names each program Git starts; the second commit turns maintenance on again, to show the trace would name it.
	const traced = (...config: string[]) => spawnSync("git", ["-C", repository, ...config, "commit", "--quiet", "--allow-empty", "-m", "next"], { env: { ...process.env, GIT_TRACE: "1" }, encoding: "utf8" });
	assert.deepEqual([traced(), traced("-c", "maintenance.auto=true")].map((run) => [run.status, run.stderr.includes("git maintenance run --auto")]), [[0, false], [0, true]]);
});

const inside = (repository: string, ...args: string[]) => execFileSync("git", ["-C", repository, ...args], { encoding: "utf8" }).trim();

test("two copies of one gitRepository share no state: a commit, a branch, a config key or a file changed in one is in no other, nor in one made after", () => {
	const files = { "README.md": "# demo\n", "spec/build.json": "[]\n" };
	const [one, other] = [gitRepository(files), gitRepository(files)];
	const first = inside(other, "rev-parse", "HEAD");
	writeFileSync(join(one, "README.md"), "# changed\n");
	inside(one, "commit", "--quiet", "--all", "-m", "second");
	inside(one, "branch", "side");
	inside(one, "config", "acme.key", "one");
	writeFileSync(join(one, "spec/build.json"), "[1]\n");
	assert.equal(inside(one, "log", "--format=%s"), "second\nfirst");
	for (const copy of [other, gitRepository(files)]) {
		assert.deepEqual([inside(copy, "rev-parse", "HEAD"), inside(copy, "log", "--all", "--format=%s"), inside(copy, "branch", "--format=%(refname:short)")], [first, "first", "main"]);
		assert.deepEqual([spawnSync("git", ["-C", copy, "config", "acme.key"]).status, inside(copy, "status", "--porcelain")], [1, ""]);
		assert.deepEqual(Object.keys(files).map((path) => readFileSync(join(copy, path), "utf8")), Object.values(files));
		assert.notEqual(spawnSync("git", ["-C", copy, "cat-file", "-e", inside(one, "rev-parse", "HEAD")]).status, 0, "nor the commit's object");
	}
});

test("gitRepository: branch main with the files in its one commit, an empty one without any, none for null; at a path given beside what lies there, its parents made; then its setup calls", () => {
	const commits = (repository: string) => inside(repository, "log", "--format=%s by %an <%ae>", "--name-only");
	assert.equal(commits(gitRepository({ "a/b/c.md": "c\n" })), "first by test <test@example.com>\n\na/b/c.md");
	assert.equal(commits(gitRepository()), "first by test <test@example.com>");
	const path = join(temporaryFolder(), "in", "acme");
	mkdirSync(path, { recursive: true });
	writeFileSync(join(path, "own.md"), "own\n");
	assert.equal(gitRepository(null, path), path);
	assert.deepEqual([inside(path, "symbolic-ref", "HEAD"), spawnSync("git", ["-C", path, "rev-parse", "--verify", "--quiet", "HEAD"]).status, inside(path, "status", "--porcelain")], ["refs/heads/main", 1, "?? own.md"]);
	const made = gitRepository({}, join(temporaryFolder(), "in", "acme"), [["tag", "v1"], ["commit", "--quiet", "--allow-empty", "-m", "next"]]);
	assert.equal(inside(made, "log", "--format=%s%d"), "next (HEAD -> main)\nfirst (tag: v1)");
});

test("gitRepository starts git for the first of the same files and setup calls only; a first one that failed is made at the next call; the user's config neither signs its commit nor has to name him", (t) => {
	const saved = { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: process.env.GIT_CONFIG_GLOBAL };
	t.after(() => void Object.assign(process.env, saved));
	const files = { "once.md": "once\n" };
	gitRepository(files);
	gitRepository(files, undefined, [["tag", "v1"]]);
	process.env.PATH = temporaryFolder();
	const copy = gitRepository(files);
	const tagged = gitRepository(files, undefined, [["tag", "v1"]]);
	for (const [other, setup] of [[{ "other.md": "" }], [null, [["tag", "v1"]]], [files, [["tag", "v2"]]]] as const) assert.throws(() => gitRepository(other, undefined, setup), { code: "ENOENT" });
	process.env.PATH = saved.PATH;
	assert.deepEqual([copy, tagged].map((repository) => inside(repository, "tag", "--list")), ["", "v1"]);
	process.env.GIT_CONFIG_GLOBAL = join(temporaryFolder(), "gitconfig");
	writeFileSync(process.env.GIT_CONFIG_GLOBAL, "[user]\n\tuseConfigOnly = true\n[commit]\n\tgpgsign = true\n[gpg]\n\tprogram = false\n");
	assert.equal(inside(gitRepository({ "other.md": "" }), "log", "--format=%s"), "first");
});

// A child that loads the kit in `cwd` with `cache` as its NODE_COMPILE_CACHE (undefined: unset) prints the variable after the load, its
// own cache folder, and the one of a `node -p` child it starts in `other` with its environment.
function compileCache(cache: string | undefined, cwd: string, other: string): { readonly env: string; readonly own?: string; readonly child: string } {
	const code = `import ${JSON.stringify(import.meta.resolve("@arthur/core/testing"))};
		import { spawnSync } from "node:child_process";
		import { getCompileCacheDir } from "node:module";
		const child = spawnSync(process.execPath, ["-p", "require('node:module').getCompileCacheDir()"], { cwd: ${JSON.stringify(other)}, encoding: "utf8" }).stdout.trim();
		console.log(JSON.stringify({ env: process.env.NODE_COMPILE_CACHE, own: getCompileCacheDir(), child }));`;
	return JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", code], { cwd, env: { ...process.env, NODE_COMPILE_CACHE: cache }, encoding: "utf8" }));
}

// Node takes any value of NODE_DISABLE_COMPILE_CACHE, an empty one too, as its off switch.
test("the kit turns on Node's compile cache, for itself and each child with its environment, in the checkout's own folder, or the one NODE_COMPILE_CACHE names, made absolute", { skip: process.env.NODE_DISABLE_COMPILE_CACHE !== undefined && "NODE_DISABLE_COMPILE_CACHE turns Node's compile cache off" }, () => {
	const [cwd, other] = [temporaryFolder(), temporaryFolder()];
	const checkout = join(import.meta.dirname, "../../../node_modules/.cache/arthur-test-compile");
	for (const [cache, folder] of [[undefined, checkout], ["", checkout], [join(other, "named"), join(other, "named")], ["relative", join(cwd, "relative")]] as const) {
		const seen = compileCache(cache, cwd, other);
		// Node keeps a folder of its own version and the user inside the one it is given.
		assert.deepEqual([seen.env, dirname(seen.own ?? ""), seen.child], [folder, folder, seen.own], `NODE_COMPILE_CACHE ${JSON.stringify(cache)}`);
	}
	assert.deepEqual(readdirSync(other), ["named"], "a child in another folder makes no cache folder there");
});

test("a tmux command under the kit reaches no live server", { skip: !hasTmux() && "tmux is not installed" }, () => {
	const run = spawnSync("tmux", ["list-sessions"], { encoding: "utf8" });
	assert.notEqual(run.status, 0, `tmux listed live sessions: ${run.stdout}`);
	assert.match(run.stderr, /no server running|error connecting/);
});

// A host that refuses every new Unix socket, as the job sandbox does, gives tmux no socket for its server: one probe at load.
const probe = Promise.withResolvers<string | false>();
const server = createServer().once("error", (error: NodeJS.ErrnoException) => probe.resolve(`this host refuses a Unix socket (${error.code}), so tmux cannot start a server`));
server.listen(join(temporaryFolder(), "probe.sock"), () => server.close(() => probe.resolve(false)));
const NO_UNIX_SOCKET = await probe.promise;

test("the kit ends, before it removes its folder, the tmux servers a test left on its sockets, tmux's default one included, and none a link leads out to", { skip: (!hasTmux() && "tmux is not installed") || NO_UNIX_SOCKET }, async (t) => {
	const kit = import.meta.resolve("@arthur/core/testing");
	const outside = join(temporaryFolder(), "tmux.sock");
	t.after(() => spawnSync("tmux", ["-S", outside, "kill-server"]));
	execFileSync("tmux", ["-S", outside, "new-session", "-d", "-s", "outside", "sleep", "300"]);
	// A child loads the kit, starts a server on a socket in its folder, one in a folder below, and one on tmux's default socket, and exits leaving all three;
	// a link in its folder leads to a live server outside it, and a link to its own folder loops.
	const code = `const { temporaryFolder } = await import(${JSON.stringify(kit)});
		const { execFileSync } = await import("node:child_process");
		const { mkdirSync, symlinkSync } = await import("node:fs");
		const deeper = temporaryFolder() + "/deeper";
		mkdirSync(deeper);
		symlinkSync(${JSON.stringify(dirname(outside))}, deeper + "/out");
		symlinkSync(".", deeper + "/self");
		const sockets = [["-S", temporaryFolder() + "/tmux.sock"], ["-S", deeper + "/tmux.sock"], []];
		for (const socket of sockets) execFileSync("tmux", [...socket, "new-session", "-d", "-s", "left", "sleep", "300"]);
		console.log(JSON.stringify(sockets.map((socket) => Number(execFileSync("tmux", [...socket, "display-message", "-p", "#{pid}"], { encoding: "utf8" })))));`;
	const run = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
	assert.equal(run.status, 0, run.stderr);
	assert.equal(run.stderr, "");
	const pids = JSON.parse(run.stdout) as number[];
	t.after(() => pids.filter(alive).forEach((pid) => process.kill(pid, "SIGKILL")));
	assert.equal(new Set(pids).size, 3, `three servers: ${pids}`);
	await until("the tmux servers' end at the kit's exit", () => !pids.some(alive), { deadlineMs: 5000 });
	assert.equal(spawnSync("tmux", ["-S", outside, "has-session", "-t", "outside"]).status, 0, "the kit ended a server outside its folder");
});

test("the kit kills, before it removes its folder, each process a test left whose working folder or command line lies in it, not itself and none outside", async (t) => {
	const kit = import.meta.resolve("@arthur/core/testing");
	// Beside the child's kit folder, in the same TMPDIR as its: a sleep working there and a node naming a file there.
	const outside = [spawn("sleep", ["300"], { cwd: temporaryFolder(), stdio: "ignore" }), spawn(process.execPath, ["-e", "setInterval(() => {}, 2 ** 30)", join(temporaryFolder(), "named")], { cwd: "/", stdio: "ignore" })];
	t.after(() => outside.forEach((one) => one.kill("SIGKILL")));
	// A child loads the kit, works in a folder of its own, leaves a sleep working there and a node naming a file there, and exits.
	const code = `const { temporaryFolder } = await import(${JSON.stringify(kit)});
		const { spawn } = await import("node:child_process");
		process.chdir(temporaryFolder());
		const left = [spawn("sleep", ["300"], { stdio: "ignore" }), spawn(process.execPath, ["-e", "setInterval(() => {}, 2 ** 30)", temporaryFolder() + "/named"], { cwd: "/", stdio: "ignore" })];
		for (const one of left) one.unref();
		console.log(JSON.stringify({ pids: left.map((one) => one.pid), cwd: process.cwd() }));`;
	const run = spawnSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" });
	assert.equal(run.status, 0, run.stderr || `ended by ${run.signal}`);
	const { pids, cwd } = JSON.parse(run.stdout) as { readonly pids: number[]; readonly cwd: string };
	t.after(() => pids.filter(alive).forEach((pid) => process.kill(pid, "SIGKILL")));
	assert.equal(existsSync(cwd), false, `${cwd} is left`);
	await until("the left processes' end at the kit's exit", () => !pids.some(alive), { deadlineMs: 5000 });
	assert.deepEqual(outside.map((one) => alive(one.pid ?? 0)), [true, true], "the kit killed a process outside its folder");
});

// A process killed but not yet reaped (a zombie, state Z) answers a signal 0; its state in /proc/<pid>/stat, after its name's last ")", tells it apart.
function alive(pid: number): boolean {
	try {
		const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
		return stat[stat.lastIndexOf(")") + 2] !== "Z";
	} catch {
		return false;
	}
}

test("omp under the kit is the fake agent with no run scripted: it fails, and no job of a test reaches the real agent", () => {
	const run = spawnSync("omp", ["-p", "--mode", "json", "Fix it."], { encoding: "utf8" });
	assert.deepEqual([run.status, run.stdout, run.stderr], [1, "", "fake agent: this test scripted no run\n"]);
});

test("the fake agent notes its start only once its extensions are loaded and their session_start handlers answered", () => {
	const agent = fakeAgent({ steps: [{ message: "Done." }] });
	const [starts, seen, extension] = ["starts.jsonl", "seen", "extension.ts"].map((name) => join(dirname(agent), name)) as [string, string, string];
	// An extension that, as the worktree guard reads the job's record, notes whether the start is noted yet as it loads and as it
	// answers session_start.
	const look = `appendFileSync(${JSON.stringify(seen)}, String(existsSync(${JSON.stringify(starts)})) + "\\n")`;
	writeFileSync(extension, `import { appendFileSync, existsSync } from "node:fs";\n${look};\nexport default (pi) => pi.on("session_start", () => ${look});\n`);
	const run = spawnSync(agent, ["-e", extension], { encoding: "utf8" });
	assert.equal(run.status, 0, run.stderr);
	assert.equal(readFileSync(seen, "utf8"), "false\nfalse\n", "no start noted while the extension loads or answers session_start");
	assert.equal(readFileSync(starts, "utf8").split("\n").length, 2, "one start, noted after");
});

test("the fake agent asks before_agent_start at the start of a -p run, as omp does, and keeps the message a handler returns; without -p it asks nothing", () => {
	const agent = fakeAgent({ steps: [{ message: "Done." }] });
	const [system, session, tells, silent] = ["system.jsonl", "session.jsonl", "tells.ts", "silent.ts"].map((name) => join(dirname(agent), name)) as [string, string, string, string];
	writeFileSync(tells, 'export default (pi) => pi.on("before_agent_start", ({ prompt, systemPrompt }) => ({ message: { content: `${prompt}: ${systemPrompt}` } }));\n');
	writeFileSync(silent, 'export default (pi) => pi.on("before_agent_start", () => undefined);\n');
	assert.equal(spawnSync(agent, ["-e", tells, "Go."]).status, 0);
	assert.equal(existsSync(system), false);
	assert.equal(spawnSync(agent, ["-p", "-e", silent, "-e", tells, "Go."]).status, 0);
	const content = "Go.: The fake agent's own system prompt.";
	assert.deepEqual(JSON.parse(readFileSync(system, "utf8")), { messages: [{ content }], step: -1 });
	assert.deepEqual(JSON.parse(readFileSync(session, "utf8").split("\n")[0] ?? ""), { type: "custom_message", content });
});

test("the fake agent runs a tool call with the input the last answering tool_call handler returns, as omp does", () => {
	const agent = fakeAgent({ steps: [{ tool: "bash", args: { command: "npm test" } }, { tool: "bash", args: { command: "ls" } }, { tool: "bash", args: { command: "pwd" } }] });
	const [seen, first, last, silent] = ["seen", "first.ts", "last.ts", "silent.ts"].map((name) => join(dirname(agent), name)) as [string, string, string, string];
	// Each handler gets the call as the model gave it; `last` notes the input each tool_result reports, the one the tool ran with.
	writeFileSync(first, `export default (pi) => pi.on("tool_call", ({ input }) => (input.command === "ls" ? {} : { input: { ...input, timeout: 1 } }));\n`);
	writeFileSync(last, `import { appendFileSync } from "node:fs";\nexport default (pi) => {\n\tpi.on("tool_call", ({ input }) => (input.command === "npm test" ? { input: { ...input, timeout: 1800 } } : undefined));\n\tpi.on("tool_result", ({ input }) => appendFileSync(${JSON.stringify(seen)}, JSON.stringify(input) + "\\n"));\n};\n`);
	writeFileSync(silent, `export default (pi) => pi.on("tool_call", () => undefined);\n`);
	const run = spawnSync(agent, ["-e", first, "-e", last, "-e", silent], { encoding: "utf8" });
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(readFileSync(seen, "utf8").trimEnd().split("\n").map((line) => JSON.parse(line)), [{ command: "npm test", timeout: 1800 }, { command: "ls" }, { command: "pwd", timeout: 1 }]);
});

function hasTmux(): boolean {
	try {
		execFileSync("tmux", ["-V"], { stdio: "ignore" });
		return true;
	} catch {
		return false;
	}
}
