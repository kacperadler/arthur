import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { watch } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { basename, delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";
import { clock } from "../src/clock.ts";
import { loadConfig } from "../src/config.ts";
import { readEvents } from "../src/event-log.ts";
import { eventBus } from "../src/events.ts";
import { insideJob } from "../src/inside-job.ts";
import type { Caps, Slice } from "../src/job-scope.ts";
import { oomFirst } from "../src/job-memory.ts";
import { jobRunner, type Spawn } from "../src/jobs.ts";
import { type AgentRun, fakeAgent, jobSlice, temporaryFolder, until } from "../src/testing.ts";

// Every job here runs in the kit's slice, `jobSlice`, never Arthur's own, and the kit removes it when the process exits.
const manager = spawnSync("systemctl", ["--user", "show-environment"]).status === 0;
const needsManager = { skip: !manager && "no systemd user manager" };
// The systemd here, 0 without one: from 253 on a scope takes `OOMPolicy`.
const systemd = Number(/^systemd (\d+)/.exec(spawnSync("systemctl", ["--version"], { encoding: "utf8" }).stdout ?? "")?.[1] ?? 0);
const git = (root: string, ...args: string[]) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
const show = (unit: string, property: string) => execFileSync("systemctl", ["--user", "show", unit, "-p", property, "--value"], { encoding: "utf8" }).trim();

// A repository `acme`, a home folder beside it, and a runner whose agent is `agent`, its jobs in `slice`; `caps` answers each
// spawn's `jobs.limits`, one answer per plugin that provides it.
function setup(agent: string, slice: Slice = jobSlice, caps: (spawn: Spawn) => readonly Caps[] = () => []) {
	const folder = temporaryFolder();
	const root = join(folder, "acme");
	mkdirSync(root);
	git(root, "init", "--quiet", "--initial-branch=main");
	writeFileSync(join(root, "README.md"), "acme\n");
	git(root, "add", "--all");
	git(root, "-c", "user.name=test", "-c", "user.email=test@example.com", "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "first");
	const home = join(folder, "home");
	const time = clock("UTC", undefined, () => new Date("2026-10-16T08:00:00Z"));
	const collect = (name: string, [spawn]: readonly unknown[]) => (name === "jobs.limits" ? [...caps(spawn as Spawn)] : []);
	return { home, jobs: jobRunner(home, root, join(root, "env"), { timeoutMinutes: 120, budgetUsd: 2, idleMinutes: 10, offlineGraceMinutes: 30, unsandboxed: true, ...slice }, agent, time, eventBus(home), collect) };
}

const read = (path: string) => (existsSync(path) ? readFileSync(path, "utf8").trim() || undefined : undefined);
const ended = (home: string) => until("job-ended", () => readEvents(home, 1).find((event) => event.name === "job-ended"));
// The cgroup of a live process; a zombie, killed and not reaped yet, is not running.
const cgroup = (pid: number) => read(`/proc/${pid}/cgroup`);
const running = (pid: number) => !/^\d+ \(.*\) Z /.test(read(`/proc/${pid}/stat`) ?? `${pid} (gone) Z `);

// An agent that first forks a daemon, in a session of its own and so out of the job's process group, notes its pid in
// `<folder>/daemon`, then plays `run` as the fake agent.
function forking(run: AgentRun): { readonly agent: string; readonly daemon: () => number | undefined } {
	const folder = temporaryFolder();
	const script = [
		"#!/bin/sh",
		`setsid sh -c 'echo $$ > "${folder}/daemon"; exec sleep 300' </dev/null >/dev/null 2>&1 &`,
		`while [ ! -s '${folder}/daemon' ]; do sleep 0.02; done`,
		`exec '${fakeAgent(run)}' "$@"`,
	];
	writeFileSync(join(folder, "omp"), `${script.join("\n")}\n`, { mode: 0o755 });
	const daemon = () => {
		const pid = read(join(folder, "daemon"));
		return pid === undefined ? undefined : Number(pid);
	};
	return { agent: join(folder, "omp"), daemon };
}

test("a job runs, with its agent, in its own scope inside the joint slice, which gets core.jobs.cpu and core.jobs.memory", needsManager, async () => {
	const gate = join(temporaryFolder(), "gate");
	const agent = fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] });
	const { home, jobs } = setup(agent, { ...jobSlice, cpu: 1.5, memory: "1G" });
	const job = await jobs.spawn({ task: "Go." });
	const record = join(home, "jobs", job.id);
	const wrapper = Number(await until("the wrapper's pid", () => read(join(record, "pid"))));
	const started = await until("the agent's start", () => read(join(agent, "..", "starts.jsonl")));
	const scope = `/${jobSlice.slice}.slice/arthur-job-${job.id}.scope`;
	assert.ok(cgroup(wrapper)?.endsWith(scope), `the wrapper: ${cgroup(wrapper)}`);
	const pid = (JSON.parse(started) as { readonly pid: number }).pid;
	assert.ok(cgroup(pid)?.endsWith(scope), `the agent: ${cgroup(pid)}`);
	assert.equal(insideJob(home, cgroup(pid) ?? "", {}), job.id, "the agent's cgroup names its job without ARTHUR_JOB");
	assert.deepEqual([show(`${jobSlice.slice}.slice`, "CPUQuotaPerSecUSec"), show(`${jobSlice.slice}.slice`, "MemoryMax")], ["1.500000s", String(2 ** 30)]);
	assert.doesNotMatch(read(join(record, "log")) ?? "", /no systemd scope/);
	writeFileSync(gate, "");
	assert.deepEqual((await ended(home)).data, { id: job.id, kind: "worker", project: "acme", state: "ended", reason: "finished" });
});

test("core.jobs.cpu left undefined gives the slice the host's cores minus one, at least one", needsManager, async () => {
	const folder = temporaryFolder();
	writeFileSync(join(folder, "arthur.config.ts"), 'export default { core: { jobs: { memory: "1G" } } };\n');
	const config = await loadConfig(join(folder, "arthur.config.ts"));
	const { home, jobs } = setup(fakeAgent({ steps: [{ message: "Done." }] }), { ...config.core.jobs, slice: jobSlice.slice });
	await jobs.spawn({ task: "Go." });
	await ended(home);
	assert.equal(show(`${jobSlice.slice}.slice`, "CPUQuotaPerSecUSec"), `${Math.max(1, availableParallelism() - 1)}s`);
});

test("a job that forks a daemon leaves nothing running once its state is final, and its scope is gone", needsManager, async () => {
	const { agent, daemon } = forking({ steps: [{ message: "Done." }] });
	const { home, jobs } = setup(agent);
	const job = await jobs.spawn({ task: "Go." });
	const event = await ended(home);
	const pid = daemon();
	assert.ok(pid !== undefined && !running(pid), `the daemon ${pid} still runs`);
	assert.equal(readFileSync(join(home, "jobs", job.id, "state"), "utf8"), "ended");
	assert.deepEqual(event.data, { id: job.id, kind: "worker", project: "acme", state: "ended", reason: "finished" });
	await until("the scope's end", () => show(`arthur-job-${job.id}.scope`, "ActiveState") === "inactive");
});

test("a continued job runs in a scope of a new name, which names its job, and a daemon the run forks is gone once it ends", needsManager, async () => {
	const folder = temporaryFolder();
	const done = fakeAgent({ steps: [{ message: "Done." }] });
	// The fake agent; started with `--continue`, it first forks a daemon, out of its process group, that notes its cgroup and pid.
	const daemon = `setsid sh -c 'cat /proc/self/cgroup > "${folder}/cgroup"; echo $$ > "${folder}/daemon"; exec sleep 300' </dev/null >/dev/null 2>&1 &`;
	const agent = join(folder, "omp");
	writeFileSync(agent, `#!/bin/sh\ncase " $* " in *" --continue "*) ${daemon} while [ ! -s '${folder}/daemon' ]; do sleep 0.02; done ;; esac\nexec '${done}' "$@"\n`, { mode: 0o755 });
	const { home, jobs } = setup(agent);
	const job = await jobs.spawn({ task: "Go." });
	await ended(home);
	assert.equal(await jobs.continue(job.id, "Go on."), undefined);
	await until("the continued run's end", () => readEvents(home, 1).filter((event) => event.name === "job-ended").length === 2);
	const cgroup = read(join(folder, "cgroup")) ?? "";
	assert.match(cgroup, new RegExp(`/${jobSlice.slice}\\.slice/arthur-job-${job.id}\\.\\d+\\.scope$`));
	assert.equal(insideJob(home, cgroup, {}), job.id, "the continued run's cgroup names its job without ARTHUR_JOB");
	const pid = Number(read(join(folder, "daemon")));
	assert.ok(!running(pid), `the daemon ${pid} still runs`);
});

test("a prepare's install runs in the job's scope before the agent, and a daemon it forks is gone once the job ends", needsManager, async () => {
	const folder = temporaryFolder();
	const { home, jobs } = setup(fakeAgent({ steps: [{ message: "Done." }] }));
	const daemon = `setsid sh -c 'echo $$ > "${folder}/daemon"; exec sleep 300' </dev/null >/dev/null 2>&1 &`;
	jobs.prepare("projects", () => ({ ARTHUR_INSTALL: `cat /proc/self/cgroup > '${folder}/cgroup'; ${daemon} while [ ! -s '${folder}/daemon' ]; do sleep 0.02; done` }));
	const job = await jobs.spawn({ task: "Go." });
	assert.deepEqual((await ended(home)).data, { id: job.id, kind: "worker", project: "acme", state: "ended", reason: "finished" });
	assert.ok(read(join(folder, "cgroup"))?.endsWith(`/${jobSlice.slice}.slice/arthur-job-${job.id}.scope`), `the install: ${read(join(folder, "cgroup"))}`);
	const pid = Number(read(join(folder, "daemon")));
	assert.ok(!running(pid), `the daemon ${pid} still runs`);
});

test("a record deleted while the job runs kills the daemon its agent forked as well", needsManager, async () => {
	const gate = join(temporaryFolder(), "gate");
	const { agent, daemon } = forking({ steps: [{ waitFor: gate }, { message: "Still here.", stopReason: "toolUse" }, { waitFor: join(gate, "never") }] });
	const { home, jobs } = setup(agent);
	const job = await jobs.spawn({ task: "Go." });
	const pid = await until("the daemon", daemon);
	assert.ok(running(pid));
	rmSync(join(home, "jobs", job.id), { recursive: true });
	writeFileSync(gate, "");
	await until("the wrapper's line", () => read(join(home, "wrapper.log"))?.includes(`job ${job.id}: its record`));
	assert.ok(!running(pid), `the daemon ${pid} still runs`);
});

test("without a user manager the job runs bare, its log saying so in one line, and ends as usual; without caps nothing more is told", async (t) => {
	noManager(t);
	const gate = join(temporaryFolder(), "gate");
	const { home, jobs } = setup(fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] }));
	const job = await jobs.spawn({ task: "Go." });
	const wrapper = Number(await until("the wrapper's pid", () => read(join(home, "jobs", job.id, "pid"))));
	// Inside a job the test itself runs in that job's scope, which the wrapper inherits: only a scope of its own is wrong.
	if (existsSync("/proc")) assert.doesNotMatch(cgroup(wrapper) ?? "", new RegExp(`arthur-job-${job.id}\\.scope`));
	writeFileSync(gate, "");
	assert.deepEqual((await ended(home)).data, { id: job.id, kind: "worker", project: "acme", state: "ended", reason: "finished" });
	const log = readFileSync(join(home, "jobs", job.id, "log"), "utf8");
	const line = /^\[arthur [^\]]+\] no systemd scope: [^\n]+; the job runs bare, without the joint limit of core\.jobs\.cpu and core\.jobs\.memory, and what it leaves behind is not killed at its end\n\[arthur [^\]]+\] agent: /;
	assert.match(log, line);
	assert.equal(log.match(/no systemd scope/g)?.length, 1, log);
	assert.deepEqual(readEvents(home, 1).filter((event) => event.name === "notice"), []);
});

test("without a user manager a job with only its ticket's caps runs bare, and the machine is told once that they are not held", async (t) => {
	noManager(t);
	const { home, jobs } = setup(fakeAgent({ steps: [{ message: "Done." }] }), jobSlice, () => [{ feature: { name: "AC0001", cpu: 1, memory: "1G" } }]);
	for (const task of ["One.", "Two."]) assert.equal(await endedWith(home, (await jobs.spawn({ task })).id), "finished");
	const notices = readEvents(home, 1).filter((event) => event.name === "notice").map((event) => JSON.stringify(event.data));
	assert.equal(notices.length, 1, notices.join("\n"));
	assert.match(notices[0] ?? "", /^\{"text":"machine local runs jobs without a systemd scope \(.+\): .*, and a ticket's CPU and memory caps, shared by all its jobs, are not held"\}$/);
});

// A folder on `PATH` until the test ends, first, or `alone`: a `systemctl` that sets any slice, and each script of `scripts`
// under its name.
function onPath(t: TestContext, scripts: Readonly<Record<string, string>>, alone = false): void {
	const bin = temporaryFolder();
	for (const [name, body] of Object.entries({ systemctl: "exit 0", ...scripts })) writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
	const saved = process.env.PATH;
	t.after(() => void (process.env.PATH = saved));
	process.env.PATH = alone ? bin : [bin, saved].join(delimiter);
}

// A job whose wrapper did not start, as `spawn` returns it: ended `failed: <reason>`, the reason `reasonIn` gives for the home
// folder, its one `job-ended` emitted, the record's end written, no agent started, and its worktree and branch kept.
async function endedAtSpawn(reasonIn: (home: string) => string): Promise<void> {
	const agent = fakeAgent({ steps: [{ message: "Done." }] });
	const { home, jobs } = setup(agent);
	const reason = reasonIn(home);
	const job = await jobs.spawn({ task: "Go." });
	assert.equal(job.failed, reason);
	const events = readEvents(home, 1).filter((event) => event.name === "job-ended");
	assert.deepEqual(events.map((event) => event.data), [{ id: job.id, kind: "worker", project: "acme", state: "ended", reason: `failed: ${reason}` }]);
	const folder = join(home, "jobs", job.id);
	const end = ["state", "reason", "result", "cost", "tool-calls", "activity", "commits"].map((name) => readFileSync(join(folder, name), "utf8"));
	assert.deepEqual(end, ["ended", `failed: ${reason}`, "", "0.0000", "0", "", ""]);
	assert.ok(readFileSync(join(folder, "log"), "utf8").endsWith(`] ended: failed: ${reason}\n`));
	assert.equal(existsSync(join(dirname(agent), "starts.jsonl")), false, "no agent started");
	assert.ok(existsSync(join(job.worktree, "README.md")));
	assert.equal(git(job.root, "branch", "--list", `arthur/${job.id}`).replace(/^[*+]?\s*/, ""), `arthur/${job.id}`);
}

test("a systemd-run that refuses the scope ends the job failed at spawn with its first stderr line", async (t) => {
	onPath(t, { "systemd-run": "printf '\\nFailed to start transient scope unit: Access denied\\nSee the logs.\\n' >&2; exit 1" });
	await endedAtSpawn(() => "systemd-run: Failed to start transient scope unit: Access denied");
});

test("a systemd-run that exits before the wrapper wrote its pid, without a word, ends the job failed at spawn", async (t) => {
	onPath(t, { "systemd-run": "exit 3" });
	await endedAtSpawn((home) => `the wrapper exited 3 before it wrote its pid; see ${join(home, "wrapper.log")}`);
});

test("a systemd-run missing while systemctl is there ends the job failed at spawn", async (t) => {
	const real = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
	onPath(t, { git: `exec '${real}' "$@"` }, true);
	await endedAtSpawn(() => "systemd-run: spawn systemd-run ENOENT");
});

test("a wrapper that writes no pid within 10 s is killed, and the job ends failed at spawn", async (t) => {
	const folder = temporaryFolder(), noted = join(folder, "pid");
	onPath(t, { "systemd-run": `echo $$ > '${noted}'; exec sleep 300` });
	// Pass or fail, the sleep goes at the test's end, as a kill the wrapper's limit missed would leave it.
	t.after(() => {
		const pid = Number(read(noted));
		if (pid > 0 && running(pid)) process.kill(pid, "SIGKILL");
	});
	// Fake time: 10 s need not pass for real. launch looks for the pid every 20 ms until its deadline, both on this clock.
	t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.now() });
	const began = watch(folder);
	let done = false;
	const ending = endedAtSpawn(() => "the wrapper wrote no pid within 10 s and was killed").finally(() => (done = true));
	for await (const { filename } of began) if (filename === "pid") break;
	for (let waited = 0; waited < 9_980; waited += 20) {
		t.mock.timers.tick(20);
		await nextTurn();
	}
	t.mock.timers.tick(19);
	await nextTurn();
	assert.equal(done, false, "still waiting 1 ms before its limit");
	t.mock.timers.tick(1);
	await ending;
	assert.equal(running(Number(read(noted))), false, "the sleep it ran is gone");
});

// No user manager to reach until the test ends: as in a container, and as on macOS, where `systemctl` is missing.
function noManager(t: TestContext): void {
	const saved = { XDG_RUNTIME_DIR: process.env.XDG_RUNTIME_DIR, DBUS_SESSION_BUS_ADDRESS: process.env.DBUS_SESSION_BUS_ADDRESS };
	t.after(() => Object.assign(process.env, saved));
	process.env.XDG_RUNTIME_DIR = temporaryFolder();
	delete process.env.DBUS_SESSION_BUS_ADDRESS;
}

// An agent that, while the file `on()` names exists, removes it and starts `node` holding `mb` MB in its own process group,
// which notes its pid in `hog` as it starts. Then it plays `run` as the fake agent, which notes each start in `starts`.
function hogging(mb: number, run: AgentRun): { readonly agent: string; readonly on: string; readonly hog: string; readonly starts: string } {
	const folder = temporaryFolder();
	const [on, hog] = [join(folder, "on"), join(folder, "hog")];
	const code = `require("fs").writeFileSync("${hog}", String(process.pid)); const a = []; for (let i = 0; i < ${mb}; i += 16) a.push(Buffer.alloc(16 << 20, 1)); setInterval(() => a.length, 1000);`;
	const played = fakeAgent(run);
	const script = ["#!/bin/sh", `if [ -e '${on}' ]; then rm '${on}'; '${process.execPath}' -e '${code}' & fi`, `exec '${played}' "$@"`];
	writeFileSync(join(folder, "omp"), `${script.join("\n")}\n`, { mode: 0o755 });
	return { agent: join(folder, "omp"), on, hog, starts: join(dirname(played), "starts.jsonl") };
}

// The reason job `id` ended with, once its record says it ended.
const endedWith = (home: string, id: string) => until(`${id}'s end`, () => read(join(home, "jobs", id, "state")) === "ended" && read(join(home, "jobs", id, "reason")));

test("a job's own caps go on its scope: its CPUQuota, at most the machine's cores, and its MemoryMax with no swap; one without a memory cap gets OOMPolicy continue from systemd 253 on", needsManager, async () => {
	const gate = join(temporaryFolder(), "gate");
	const cores = availableParallelism();
	const { home, jobs } = setup(fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] }), jobSlice, (spawn) => [spawn.task === "Small." ? { cpu: 0.5, memory: "300M" } : { cpu: cores + 2 }]);
	const [small, large] = [await jobs.spawn({ task: "Small." }), await jobs.spawn({ task: "Large." })];
	await until("both wrappers", () => [small, large].every((job) => read(join(home, "jobs", job.id, "pid")) !== undefined));
	const unit = (id: string) => `arthur-job-${id}.scope`;
	assert.deepEqual(["CPUQuotaPerSecUSec", "MemoryMax", "MemorySwapMax"].map((property) => show(unit(small.id), property)), ["500ms", String(300 * 2 ** 20), "0"]);
	assert.deepEqual(["CPUQuotaPerSecUSec", "MemoryMax"].map((property) => show(unit(large.id), property)), [`${cores}s`, "infinity"]);
	// Without a memory cap too (AR0758): a kill at a cap above the job does not stop its scope, so the wrapper's sample ends the job.
	if (systemd >= 253) assert.equal(show(unit(large.id), "OOMPolicy"), "continue");
	assert.deepEqual([read(join(home, "jobs", small.id, "cpu")), read(join(home, "jobs", small.id, "memory"))], ["0.5", "300M"]);
	writeFileSync(gate, "");
	for (const job of [small, large]) assert.equal(await endedWith(home, job.id), "finished", "CPU over its cap is slowed, not stopped");
});

test("arthur continue sets the ticket's slice to the caps in force now, not to those kept at the job's spawn; a memory cap with no swap beyond it", needsManager, async () => {
	const gate = join(temporaryFolder(), "gate");
	let answer: Caps = { feature: { name: "AC0001", cpu: 1, memory: "300M" } };
	const { home, jobs } = setup(fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] }), jobSlice, () => [answer]);
	const job = await jobs.spawn({ task: "Go." });
	const slice = `${jobSlice.slice}-AC0001.slice`;
	const limits = ["CPUQuotaPerSecUSec", "MemoryMax", "MemorySwapMax"];
	assert.deepEqual(limits.map((property) => show(slice, property)), ["1s", String(300 * 2 ** 20), "0"]);
	// The joint slice keeps its swap: only a ticket's slice gets MemorySwapMax.
	assert.deepEqual(limits.map((property) => show(`${jobSlice.slice}.slice`, property)), ["2s", String(2 * 2 ** 30), "infinity"]);
	writeFileSync(gate, "");
	assert.equal(await endedWith(home, job.id), "finished");
	rmSync(gate);
	answer = { memory: "400M", feature: { name: "AC0001" } };
	assert.equal(await jobs.continue(job.id, "Go on."), undefined);
	assert.deepEqual(limits.map((property) => show(slice, property)), ["infinity", "infinity", "infinity"]);
	// The continued run's scope, named by the time it started: the one its wrapper runs in.
	const unit = basename(cgroup(Number(read(join(home, "jobs", job.id, "pid")))) ?? "");
	assert.match(unit, new RegExp(`^arthur-job-${job.id}\\.\\d+\\.scope$`));
	assert.equal(show(unit, "MemoryMax"), String(400 * 2 ** 20));
	assert.deepEqual(["cpu", "memory", "feature", "feature-cpu", "feature-memory"].map((name) => read(join(home, "jobs", job.id, name)) ?? ""), ["", "400M", "AC0001", "", ""]);
	writeFileSync(gate, "");
	assert.equal(await endedWith(home, job.id), "finished");
});

test("with no plugin providing jobs.limits a job's scope has no cap of its own: the joint slice is its only limit", needsManager, async () => {
	const gate = join(temporaryFolder(), "gate");
	const { home, jobs } = setup(fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] }));
	const job = await jobs.spawn({ task: "Go." });
	await until("the wrapper", () => read(join(home, "jobs", job.id, "pid")));
	assert.deepEqual(["CPUQuotaPerSecUSec", "MemoryMax"].map((property) => show(`arthur-job-${job.id}.scope`, property)), ["infinity", "infinity"]);
	writeFileSync(gate, "");
	assert.equal(await endedWith(home, job.id), "finished");
});

test("two plugins that provide jobs.limits refuse the spawn before anything exists", async () => {
	const { home, jobs } = setup(fakeAgent({ steps: [{ message: "Done." }] }), jobSlice, () => [{}, {}]);
	await assert.rejects(jobs.spawn({ task: "Go." }), { message: 'call("jobs.limits"): provided by 2 plugins; call needs exactly one' });
	assert.equal(existsSync(join(home, "jobs")), false);
});

test("a job over its memory cap ends limit: memory, and another job with a cap keeps running", needsManager, async () => {
	const gate = join(temporaryFolder(), "gate");
	const { agent, on } = hogging(640, { steps: [{ waitFor: gate }, { message: "Done." }] });
	const { home, jobs } = setup(agent, jobSlice, () => [{ memory: "300M" }]);
	writeFileSync(on, "");
	const hog = await jobs.spawn({ task: "Hog." });
	const other = await jobs.spawn({ task: "Go." });
	// The wrapper stops the agent at its next sample, or the kernel killed the agent as well (it scores 1000): either is the cap.
	assert.equal(await endedWith(home, hog.id), "limit: memory: the job went over its memory cap of 300M");
	assert.equal(readFileSync(join(home, "jobs", other.id, "state"), "utf8"), "working");
	assert.ok(running(Number(read(join(home, "jobs", other.id, "pid")))), "the other job's wrapper runs on");
	writeFileSync(gate, "");
	assert.equal(await endedWith(home, other.id), "finished");
});

// The kernel kills the process of the highest score in a scope over its cap, and once killed a second one before the first one's
// memory was freed: the wrapper, so the job never ended. The agent's tree scores 1000, the most, and the wrapper its own.
test("over a memory cap the kernel takes the agent and what it started first, never the wrapper: their oom_score_adj is 1000, the wrapper's its own", needsManager, async () => {
	const gate = join(temporaryFolder(), "gate");
	const { agent, daemon } = forking({ steps: [{ waitFor: gate }, { message: "Done." }] });
	const { home, jobs } = setup(agent, jobSlice, () => [{ memory: "300M" }]);
	const job = await jobs.spawn({ task: "Go." });
	const pid = await until("the daemon", daemon);
	const wrapper = Number(read(join(home, "jobs", job.id, "pid")));
	const score = (pid: number | "self") => read(`/proc/${pid}/oom_score_adj`);
	assert.notEqual(score("self"), "1000");
	// The agent may fork the daemon before the wrapper, starved of CPU, has put its own score back.
	await until("the wrapper's own score back", () => score(wrapper) === score("self"));
	assert.equal(score(pid), "1000");
	writeFileSync(gate, "");
	assert.equal(await endedWith(home, job.id), "finished");
});

// Inside a job's sandbox nothing under /proc can be written (job-sandbox.ts), and a test there spawns jobs all the same: their
// agents start with the score as it is.
test("oomFirst runs start at oom_score_adj 1000 and puts the score back, runs it as it is where the write is refused, and throws any other error", () => {
	const folder = temporaryFolder();
	const [file, other] = [join(folder, "oom_score_adj"), join(folder, "other")];
	writeFileSync(file, "0\n");
	assert.equal(oomFirst(() => readFileSync(file, "utf8"), file), "1000");
	assert.equal(readFileSync(file, "utf8"), "0\n");
	// The real file where this process may not write it (inside a job), else one made unwritable.
	const refuses = (path: string) => {
		try {
			writeFileSync(path, readFileSync(path, "utf8"));
			return false;
		} catch {
			return true;
		}
	};
	const real = "/proc/self/oom_score_adj";
	const refused = existsSync(real) && refuses(real) ? real : file;
	chmodSync(file, 0o444);
	assert.ok(refuses(refused), `${refused} refuses a write`);
	assert.equal(oomFirst(() => "started", refused), "started");
	// With no file size allowed the write fails with EFBIG, which is no refusal.
	writeFileSync(other, "0\n");
	const script = `import { oomFirst } from ${JSON.stringify(join(import.meta.dirname, "../src/job-memory.ts"))};
try { oomFirst(() => process.stdout.write("started"), ${JSON.stringify(other)}); } catch (error) { process.stdout.write(error.code); }`;
	const run = spawnSync("bash", ["-c", 'ulimit -f 0; exec "$0" --input-type=module -e "$1"', process.execPath, script], { encoding: "utf8" });
	assert.equal(run.stdout, "EFBIG", run.stderr);
});

test("without a user manager a job over its memory cap is stopped within one 10 s sample, and the machine is told once", async (t) => {
	noManager(t);
	// A sample of 500 ms in place of 10 s, which launch passes on to the wrapper under the test runner only.
	process.env.ARTHUR_TEST_MEMORY_SAMPLE_MS = "500";
	t.after(() => delete process.env.ARTHUR_TEST_MEMORY_SAMPLE_MS);
	const gate = join(temporaryFolder(), "gate");
	const { agent, on, hog } = hogging(640, { steps: [{ waitFor: gate }, { message: "Done." }] });
	const { home, jobs } = setup(agent, jobSlice, () => [{ cpu: 1, memory: "300M" }]);
	writeFileSync(on, "");
	const job = await jobs.spawn({ task: "Hog." });
	const pid = Number(await until("the hog's start", () => read(hog)));
	const started = Date.now();
	assert.equal(await endedWith(home, job.id), "limit: memory: the job went over its memory cap of 300M");
	// What the hog takes to hold its memory, one sample, and the stop: far below the 10 s of one real sample.
	assert.ok(Date.now() - started < 4_000, `stopped ${Date.now() - started} ms after the hog started`);
	assert.equal(running(pid), false, "the hog is stopped with the agent");
	writeFileSync(gate, "");
	const next = await jobs.spawn({ task: "Go." });
	assert.equal(await endedWith(home, next.id), "finished");
	const notices = readEvents(home, 1).filter((event) => event.name === "notice").map((event) => event.data);
	assert.equal(notices.length, 1, JSON.stringify(notices));
	assert.match(JSON.stringify(notices[0]), /^\{"text":"machine local runs jobs without a systemd scope \(.+\): a job's memory cap there is held by sampling its processes every 10 s, its CPU is not capped, and a ticket's CPU and memory caps, shared by all its jobs, are not held"\}$/);
});

// Without the test's sample the wrapper's first sample comes 10 s after its start: a hog over the cap whose job ends before
// then ends finished; a sample every few ms, as one of no value would be, stops it first.
test("without the test's sample a job without a user manager is sampled every 10 s, not at once: one over its cap that ends sooner ends finished", async (t) => {
	noManager(t);
	assert.equal(process.env.ARTHUR_TEST_MEMORY_SAMPLE_MS, undefined);
	const gate = join(temporaryFolder(), "gate");
	const { agent, on, hog } = hogging(640, { steps: [{ waitFor: gate }, { message: "Done." }] });
	const { home, jobs } = setup(agent, jobSlice, () => [{ memory: "300M" }]);
	writeFileSync(on, "");
	const job = await jobs.spawn({ task: "Hog." });
	const pid = Number(await until("the hog's start", () => read(hog)));
	t.after(() => void (running(pid) && process.kill(pid, "SIGKILL")));
	const resident = () => Number(/^VmRSS:\s+(\d+) kB$/m.exec(read(`/proc/${pid}/status`) ?? "")?.[1] ?? 0) * 1024;
	await until("the hog over the cap", () => resident() > 300 * 2 ** 20 || read(join(home, "jobs", job.id, "state")) === "ended");
	writeFileSync(gate, "");
	assert.equal(await endedWith(home, job.id), "finished");
});

test("a test's memory sample and scope reach the wrapper only under node's test runner; no other ARTHUR_ variable does", async (t) => {
	const gate = join(temporaryFolder(), "gate");
	t.after(() => writeFileSync(gate, ""));
	const { home, jobs } = setup(fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] }));
	const context = process.env.NODE_TEST_CONTEXT;
	t.after(() => {
		for (const name of ["ARTHUR_TEST_MEMORY_SAMPLE_MS", "ARTHUR_TEST_SCOPE", "ARTHUR_OTHER"]) delete process.env[name];
		if (context !== undefined) process.env.NODE_TEST_CONTEXT = context;
	});
	Object.assign(process.env, { ARTHUR_TEST_MEMORY_SAMPLE_MS: "500", ARTHUR_TEST_SCOPE: join(temporaryFolder(), "none.scope"), ARTHUR_OTHER: "set" });
	// The names of the `ARTHUR_` variables the wrapper started with.
	const started = async () => {
		const { id } = await jobs.spawn({ task: "Go." });
		const environ = readFileSync(`/proc/${read(join(home, "jobs", id, "pid"))}/environ`, "utf8").split("\0");
		return environ.map((line) => line.split("=")[0] ?? "").filter((name) => name.startsWith("ARTHUR_")).toSorted();
	};
	assert.deepEqual(await started(), ["ARTHUR_GUARDED", "ARTHUR_TEST_MEMORY_SAMPLE_MS", "ARTHUR_TEST_SCOPE"]);
	delete process.env.NODE_TEST_CONTEXT;
	assert.deepEqual(await started(), ["ARTHUR_GUARDED"]);
});

// What `systemd-run` gets before `--`, the scope's properties last, for a job with these caps where `systemctl --version` says this.
// From systemd 253 on every scope gets OOMPolicy continue, that of a job without a memory cap too (AR0758), so no kill stops
// the scope with the wrapper in it; an older systemd takes none on a scope.
const [CAP, CONTINUE] = [["-p", "MemoryMax=300M", "-p", "MemorySwapMax=0"], ["-p", "OOMPolicy=continue"]];
const [V252, V253] = ["systemd 252 (252.39-1~deb12u1)", "systemd 253 (253.5-1ubuntu6)"];
const PROPERTIES: readonly (readonly [string, string, Caps, readonly string[]])[] = [
	["a job without a cap on systemd 253 gets OOMPolicy continue", V253, {}, CONTINUE],
	["a job without a cap on systemd 252 gets none", V252, {}, []],
	["a job without a cap where systemctl names no version gets none", "", {}, []],
	["a job with a memory cap on systemd 253 gets the cap and OOMPolicy continue", V253, { memory: "300M" }, [...CAP, ...CONTINUE]],
	["a job with a memory cap on systemd 252 gets the cap alone", V252, { memory: "300M" }, CAP],
	["a job with its ticket's memory cap alone on systemd 255 gets OOMPolicy continue", "systemd 255 (255.4-1ubuntu8)", { feature: { name: "AC0001", memory: "300M" } }, CONTINUE],
];
for (const [name, version, caps, properties] of PROPERTIES)
	test(`the scope's properties: ${name}`, async (t) => {
		const args = join(temporaryFolder(), "args");
		onPath(t, { systemctl: `[ "$1" = --version ] && echo '${version}'; exit 0`, "systemd-run": `printf '%s\\n' "$@" > '${args}'; exit 1` });
		const { jobs } = setup(fakeAgent({ steps: [{ message: "Done." }] }), jobSlice, () => [caps]);
		const job = await jobs.spawn({ task: "Go." });
		const given = readFileSync(args, "utf8").split("\n");
		const slice = `${jobSlice.slice}${caps.feature === undefined ? "" : `-${caps.feature.name}`}.slice`;
		assert.deepEqual(given.slice(0, given.indexOf("--")), ["--user", "--scope", "--quiet", "--collect", `--slice=${slice}`, `--unit=arthur-job-${job.id}.scope`, ...properties]);
	});

test("a job over its ticket's memory cap ends limit: memory naming the ticket, and the ticket's other job, whose process was not killed, runs on", needsManager, async () => {
	const gate = join(temporaryFolder(), "gate");
	const { agent, on, starts } = hogging(640, { steps: [{ waitFor: gate }, { message: "Done." }] });
	const { home, jobs } = setup(agent, jobSlice, () => [{ memory: "1G", feature: { name: "AC0001", memory: "400M" } }]);
	const other = await jobs.spawn({ task: "Go." });
	const started = await until("the other job's agent", () => read(starts));
	// The other job's agent is no candidate before the hog's job: the hog and its agent score 1000, it takes back this process's
	// own, from here, since its sandbox lets it write nothing under /proc (job-sandbox.ts).
	writeFileSync(`/proc/${(JSON.parse(started) as { readonly pid: number }).pid}/oom_score_adj`, read("/proc/self/oom_score_adj") ?? "0");
	writeFileSync(on, "");
	const hog = await jobs.spawn({ task: "Hog." });
	assert.equal(await endedWith(home, hog.id), "limit: memory: the jobs of ticket AC0001 went over their memory cap of 400M");
	// Its end says it ran on: a job of the ticket that the slice's cap ended would end limit: memory.
	writeFileSync(gate, "");
	assert.equal(await endedWith(home, other.id), "finished");
});

const ABOVE = "limit: memory: the kernel killed a process of the job, out of memory at a cap above the job: the one all jobs share, or the machine's";

// systemd stops a scope after an out-of-memory kill in it, unless its OOMPolicy is continue, as every job's is from systemd 253
// on (AR0758): SIGTERM to each of its processes, the wrapper among them (AR0740). The scope here is a folder of the test's
// (`ARTHUR_TEST_SCOPE`) and the kernel's log a `journalctl` of its own, so the wrapper's part runs without a user manager,
// inside a job too; the kernel's is the test below.
test("once its scope counts an out-of-memory kill a job ends limit: memory, at systemd's SIGTERM or the next sample, its log naming the killed process; a SIGTERM without a kill is arthur stop's", async (t) => {
	noManager(t);
	const folder = temporaryFolder();
	const scope = join(folder, "arthur-job-acme.scope");
	mkdirSync(scope);
	const count = (kills: number) => writeFileSync(join(scope, "memory.events"), `low 0\nhigh 0\nmax 0\noom 0\noom_kill ${kills}\noom_group_kill 0\n`);
	const lines = [
		"oom-kill:constraint=CONSTRAINT_MEMCG,nodemask=(null),cpuset=user.slice,mems_allowed=0,oom_memcg=/user.slice/arthur-jobs.slice,task_memcg=/user.slice/arthur-jobs.slice/arthur-job-acme.scope,task=bun,pid=4242,uid=1000",
		"Memory cgroup out of memory: Killed process 4242 (bun) total-vm:42129440kB, anon-rss:16654488kB, file-rss:32000kB, shmem-rss:0kB, UID:1000 pgtables:43076kB oom_score_adj:1000",
	];
	writeFileSync(join(folder, "journalctl"), `#!/bin/sh\ncat <<'END'\n${lines.join("\n")}\nEND\n`, { mode: 0o755 });
	const saved = process.env.PATH;
	t.after(() => {
		process.env.PATH = saved;
		delete process.env.ARTHUR_TEST_SCOPE;
	});
	Object.assign(process.env, { PATH: [folder, saved].join(delimiter), ARTHUR_TEST_SCOPE: scope });
	const gate = join(temporaryFolder(), "gate");
	const { home, jobs } = setup(fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] }));
	// A new job whose scope counts `kills` once its agent runs, its wrapper then sent SIGTERM or left to its sample: its reason and log.
	const run = async (kills: number, sigterm: boolean) => {
		count(0);
		const job = await jobs.spawn({ task: "Go." });
		const log = join(home, "jobs", job.id, "log");
		await until("the agent", () => read(log)?.includes("] agent: "));
		count(kills);
		if (sigterm) process.kill(Number(read(join(home, "jobs", job.id, "pid"))), "SIGTERM");
		return [await endedWith(home, job.id), readFileSync(log, "utf8")] as const;
	};
	for (const sigterm of [true, false]) {
		const [reason, log] = await run(1, sigterm);
		assert.equal(reason, ABOVE, `SIGTERM: ${sigterm}`);
		const told = new RegExp(`\\] limit: memory: stopping the agent\\n(?:.*\\n)*\\[arthur [^\\]]+\\] the kernel: oom-kill:.*,task=bun,pid=4242,uid=1000\\n\\[arthur [^\\]]+\\] the kernel: Memory cgroup out of memory: Killed process 4242 \\(bun\\) total-vm:42129440kB, anon-rss:16654488kB, .*\\n(?:.*\\n)*\\[arthur [^\\]]+\\] ended: ${ABOVE}\\n$`);
		assert.match(log, told);
		assert.doesNotMatch(log, /arthur stop/);
	}
	const [reason, log] = await run(0, true);
	assert.equal(reason, "stopped");
	assert.match(log, /\] arthur stop: stopping the agent\n/);
	assert.doesNotMatch(log, /the kernel|limit: memory/);
});

// The kernel's and systemd's part: the joint slice's cap is the only one and the kernel kills the hog there. Without OOMPolicy
// continue systemd then stopped the job's scope with SIGTERM, which the wrapper took for arthur stop (AR0740), and with SIGKILL,
// the wrapper's too, at a second kill while it stopped (AR0758); with it, from systemd 253 on, the scope runs on and the
// wrapper's sample ends the job. The kernel's log names the hog where this user may read it (the groups adm and
// systemd-journal). It waits for each of those states in turn, and says what held when one did not come (AR0754): of a run
// that fails on CI only its annotation is readable without a token.
test("a job without a cap whose process the kernel kills at the joint slice's cap ends limit: memory, not stopped, its log naming the process", needsManager, async (t) => {
	const unit = `${jobSlice.slice}.slice`;
	// No swap beyond the joint cap, so the hog reaches it; the slice keeps its swap for the other tests.
	execFileSync("systemctl", ["--user", "set-property", "--runtime", unit, "MemorySwapMax=0"]);
	t.after(() => execFileSync("systemctl", ["--user", "set-property", "--runtime", unit, "MemorySwapMax=infinity"]));
	const gate = join(temporaryFolder(), "gate");
	const { agent, on, hog } = hogging(640, { steps: [{ waitFor: gate }, { message: "Done." }] });
	const { home, jobs } = setup(agent, { ...jobSlice, memory: "300M" });
	writeFileSync(on, "");
	const job = await jobs.spawn({ task: "Hog." });
	const folder = join(home, "jobs", job.id);
	// A wait in vain fails with what held then: the slice's memory events, whether the hog and the wrapper run, the job's log.
	const told = <T>(wait: Promise<T>) =>
		wait.catch((error: Error) => {
			const [hogs, wrapper] = [hog, join(folder, "pid")].map((file) => (running(Number(read(file))) ? "runs" : "is gone"));
			const events = read(`/sys/fs/cgroup${show(unit, "ControlGroup")}/memory.events`)?.replaceAll("\n", ", ");
			return assert.fail(`${error.message}; the slice's memory.events: ${events}; the hog ${hogs}, the wrapper ${wrapper}; the job's log:\n${read(join(folder, "log"))}`);
		});
	const pid = Number(await told(until("the hog's start", () => read(hog))));
	await told(until("the hog's end at the joint slice's cap", () => !running(pid)));
	assert.equal(await told(endedWith(home, job.id)), ABOVE);
	const log = readFileSync(join(folder, "log"), "utf8");
	assert.doesNotMatch(log, /arthur stop/);
	const readable = spawnSync("journalctl", ["-k", "-n", "1", "-o", "cat", "--no-pager"], { encoding: "utf8" }).stdout?.trim();
	assert.match(log, readable ? new RegExp(`\\] the kernel: .*Killed process ${pid} \\(`) : /\] the kernel's log names no process killed in arthur-job-/);
});
