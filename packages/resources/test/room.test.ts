import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import os from "node:os";
import { delimiter, dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { loadConfig } from "@arthur/core";
import { everyOption, type OptionTable } from "@arthur/core/option-table";
import { fakeAgent, fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { table } from "../src/resource-options.ts";
import { type ResourcesOptions, resources } from "../src/resources.ts";
import { roomOf } from "../src/room.ts";

const GB = 2 ** 30;
const CORES = os.availableParallelism();
const NOW = new Date("2026-10-18T10:00:00Z");

// The fake `ssh` on PATH, for this file: each call noted in `ssh.log`; on host `<host>` it prints `<machines>/<host>/free.json`,
// as `node -e` there would, or, when `<machines>/<host>/fail` exists, ssh's own line from it on stderr and exit code 255; when
// `<machines>/<host>/real` exists, it runs the command here.
const bin = temporaryFolder();
const machines = temporaryFolder();
const sshLog = join(bin, "ssh.log");
writeFileSync(
	join(bin, "ssh"),
	`#!/bin/sh
printf '%s\\n' "$*" >> '${sshLog}'
while [ $# -gt 0 ]; do case "$1" in -o) shift 2;; -*) shift;; *) break;; esac; done
there='${machines}'/"$1"
if [ -e "$there/fail" ]; then cat "$there/fail" >&2; exit 255; fi
if [ -e "$there/real" ]; then shift; exec sh -c "$*"; fi
cat "$there/free.json"
`,
	{ mode: 0o755 },
);
process.env.PATH = [bin, process.env.PATH].join(delimiter);
const sshCalls = () => (existsSync(sshLog) ? readFileSync(sshLog, "utf8").trim().split("\n").length : 0);

// Machine `host` answers this free CPU and memory, on 8 cores and 16 GB; `fail` makes ssh fail with that line instead.
function gpu(freeCores: number, freeBytes: number, fail?: string): void {
	const there = join(machines, "gpu");
	rmSync(there, { recursive: true, force: true });
	mkdirSync(there, { recursive: true });
	writeFileSync(join(there, "free.json"), `${JSON.stringify({ cores: 8, load: 8 - freeCores, free: freeBytes, total: 16 * GB })}\n`);
	if (fail !== undefined) writeFileSync(join(there, "fail"), `${fail}\n`);
}

// `local` answers this free CPU and memory through Node's `os`, until the test ends: its cores busy for `CORES - freeCores` ms
// of CPU time per ms, and a load average of twice its cores, as waits on disk would make it. The clock the check times its
// second by moves only as `cpus()` is read, so the cores in use come out exact however late the timer fires.
function local(t: TestContext, freeCores: number, freeBytes: number): void {
	let clock = 0;
	t.mock.method(performance, "now", () => clock);
	t.mock.method(os, "cpus", () => [{ model: "fake", speed: 1000, times: { user: (CORES - freeCores) * (clock += 500), nice: 0, sys: 0, idle: 0, irq: 0 } }]);
	t.mock.method(os, "loadavg", () => [CORES * 2, CORES * 2, CORES * 2]);
	t.mock.method(os, "freemem", () => freeBytes);
	syncBuiltinESMExports();
	t.after(() => {
		t.mock.restoreAll();
		syncBuiltinESMExports();
	});
}

// A job reserves 1 GB and half a core; 1 GB and half a core stay free.
const OPTIONS: ResourcesOptions = { perJob: { cpu: 0.5, memory: "1G" }, keepFree: { cpu: 0.5, memory: "1G" } };

// The plugin on a fake host over a repository of one commit, with the machine `gpu` registered, its clock at NOW, and `omp`
// the fake agent that waits until the test releases it.
async function load(t: TestContext, options: ResourcesOptions = OPTIONS) {
	rmSync(sshLog, { force: true });
	const root = temporaryFolder();
	execFileSync("git", ["init", "--quiet", "--initial-branch=main", root]);
	execFileSync("git", ["-C", root, "-c", "user.name=test", "-c", "user.email=test@example.com", "commit", "--quiet", "--allow-empty", "-m", "first"]);
	const gate = join(temporaryFolder(), "gate");
	const saved = process.env.PATH;
	process.env.PATH = [dirname(fakeAgent({ steps: [{ waitFor: gate }, { message: "Done." }] })), saved].join(delimiter);
	const release = () => writeFileSync(gate, "");
	t.after(() => {
		release();
		process.env.PATH = saved;
	});
	const plugin = resources(options);
	const fake = fakeHost({ name: "resources", options, root, now: NOW });
	fake.host.jobs.registerMachine({ name: "gpu", ssh: "gpu", home: "/home/arthur/.arthur", labels: {} });
	await fake.setup(plugin);
	const home = dirname(fake.host.folder);
	const records = () => (existsSync(join(home, "jobs")) ? readdirSync(join(home, "jobs")) : []);
	const notices = () => fake.emitted.filter((event) => event.name === "notice").map((event) => (event.data as { text: string }).text);
	return { fake, plugin, home, release, records, notices };
}

const sample = (cores: number, load: number, free: number, total = 16 * GB) => ({ at: NOW.toISOString(), jobs: [], cores, load, free, total });
// What the plugin told the coordinator, each `coordinator-message` it emitted.
const told = (fake: { readonly emitted: readonly { readonly name: string; readonly data: unknown }[] }) =>
	fake.emitted.filter((event) => event.name === "coordinator-message").map((event) => (event.data as { text: string }).text);

test("keepFree takes cpu, 0 or more cores, and memory in bytes or a percentage; anything else is refused at load", async () => {
	const folder = temporaryFolder();
	writeFileSync(join(folder, "arthur.config.ts"), "export default { core: {} };\n");
	const core = (await loadConfig(join(folder, "arthur.config.ts"))).core;
	const check = (keepFree: unknown) => resources({}).check?.({ keepFree } as ResourcesOptions, core);
	assert.deepEqual(check({ cpu: 0, memory: "512M" }), []);
	assert.deepEqual(check({ cpu: 1.5, memory: "10%" }), []);
	assert.deepEqual(check({ cpu: -1, memory: "infinity", swap: "20G" }), [
		{ path: "keepFree.swap", problem: "unknown key; keys: cpu, memory, disk" },
		{ path: "keepFree.cpu", problem: "expected a number of cores, 0 or more, got -1" },
		{ path: "keepFree.memory", problem: 'expected bytes with K, M, G or T ("2G") or a percentage of the machine\'s memory ("10%"), got "infinity"' },
	]);
	assert.deepEqual(check({ memory: 2 }), [{ path: "keepFree.memory", problem: 'expected bytes with K, M, G or T ("2G") or a percentage of the machine\'s memory ("10%"), got 2' }]);
	assert.deepEqual(check([]), [{ path: "keepFree", problem: "expected an object with cpu, memory, disk, got a list" }]);
});

test("the room: what is free less keepFree, in whole perJob reservations; one exactly equal to what is left fits, a byte or a thousandth of a core less does not", () => {
	const job = { cpu: 2, memory: "2G" };
	const keep = { cpu: 1, memory: "2G" };
	assert.deepEqual(roomOf("local", sample(8, 3, 6 * GB), 0, job, keep), { jobs: 2, line: "local: room for 2 more jobs (6.0 GB, 5.0 cores free)" });
	assert.equal(roomOf("local", sample(8, 5, 4 * GB), 0, job, keep).jobs, 1, "exactly one reservation left, on both");
	assert.deepEqual(roomOf("local", sample(8, 5, 4 * GB - 1), 0, job, keep), {
		jobs: 0,
		line: "local: no room, short of 0.1 GB memory (4.0 GB, 3.0 cores free; keepFree 2.0 GB, 1.0 cores; a job reserves 2.0 GB, 2.0 cores)",
	});
	assert.deepEqual(roomOf("local", sample(8, 5.001, 4 * GB), 0, job, keep).line, "local: no room, short of 0.1 cores (4.0 GB, 3.0 cores free; keepFree 2.0 GB, 1.0 cores; a job reserves 2.0 GB, 2.0 cores)");
	assert.deepEqual(roomOf("local", sample(8, 3, 6 * GB), 1, job, keep), { jobs: 1, line: "local: room for 1 more job (4.0 GB, 3.0 cores free)" }, "a job started since the check, at its reservation");
	assert.equal(
		roomOf("local", sample(8, 3, 6 * GB), 2, job, keep).line,
		"local: no room, short of 2.0 GB memory and 2.0 cores (2.0 GB, 1.0 cores free; keepFree 2.0 GB, 1.0 cores; a job reserves 2.0 GB, 2.0 cores; reserved for 2 jobs started since the check)",
	);
	assert.equal(roomOf("small", sample(2, 0, 8 * GB), 0, { cpu: 4 }, {}).jobs, 1, "a cpu above the machine's cores reserves its cores");
	assert.equal(roomOf("local", sample(8, 9, 8 * GB), 0, {}, {}).jobs, Infinity, "no reservation, no floor: room for any number, a load above the cores counting as none free");
	assert.equal(roomOf("local", sample(8, 0, 8 * GB), 0, { memory: "infinity" }, { memory: "8G" }).line, "local: room for any number of jobs, perJob reserving nothing (8.0 GB, 8.0 cores free)");
	assert.deepEqual(roomOf("local", sample(8, 0, 1 * GB), 0, {}, { memory: "2G" }).line, "local: no room, short of 1.0 GB memory (1.0 GB, 8.0 cores free; keepFree 2.0 GB, 0.0 cores; a job reserves 0.0 GB, 0.0 cores)");
	assert.equal(roomOf("gpu", sample(8, 0, 8 * GB), 0, { memory: "25%" }, {}).jobs, 2, "a percentage of the machine's own memory: 4 GB of 16");
	assert.deepEqual(roomOf("gpu", { at: NOW.toISOString(), jobs: [], error: "ssh failed: refused" }, 0, job, keep), { jobs: 0, line: "gpu: no room, its check failed: ssh failed: refused" });
	assert.deepEqual(roomOf("gpu", undefined, 0, job, keep), { jobs: 0, line: "gpu: no room, not checked yet" });
});

test("every spawn is refused while no machine has room, naming each machine and its shortfall, before any record exists", async (t) => {
	local(t, 0.75, 1.5 * GB);
	gpu(0.5, 3 * GB);
	const { fake, records } = await load(t);
	const machines =
		"local: no room, short of 0.5 GB memory and 0.3 cores (1.5 GB, 0.8 cores free; keepFree 1.0 GB, 0.5 cores; a job reserves 1.0 GB, 0.5 cores); " +
		"gpu: no room, short of 0.5 cores (3.0 GB, 0.5 cores free; keepFree 1.0 GB, 0.5 cores; a job reserves 1.0 GB, 0.5 cores)";
	const reason = `no room on local for another job: ${machines}; the coordinator is told once local has room again: spawn again then`;
	await assert.rejects(fake.host.jobs.spawn({ task: "Go." }), { message: `refused by resources: ${reason}` });
	assert.deepEqual(fake.collect("refusal.lasting", reason), [false], "a wait lifts it: delivery's hand-back keeps its step");
	await assert.rejects(fake.host.jobs.spawn({ task: "Go.", machine: "gpu" }), { message: `refused by resources: no room on gpu for another job: ${machines}; the coordinator is told once gpu has room again: spawn again then` });
	assert.deepEqual(records(), []);
});

test("a reservation exactly equal to what is left starts; two spawns at once never both take the last room; a job's end frees it", async (t) => {
	local(t, 1, 2 * GB);
	gpu(0, 0);
	const { fake, release, records } = await load(t);
	const [one, two] = await Promise.allSettled([fake.host.jobs.spawn({ task: "One." }), fake.host.jobs.spawn({ task: "Two." })]);
	const started = [one, two].flatMap((each) => (each.status === "fulfilled" ? [each.value.id] : []));
	const refused = [one, two].flatMap((each) => (each.status === "rejected" ? [String(each.reason)] : []));
	assert.equal(started.length, 1, refused.join("\n"));
	assert.match(refused[0] ?? "", /^Error: refused by resources: no room on local for another job: local: no room, short of 1\.0 GB memory and 0\.5 cores \(1\.0 GB, 0\.5 cores free; .*; reserved for 1 job started since the check\); gpu: /);
	assert.deepEqual(records(), started);
	release();
	await until("the job's end", () => fake.host.jobs.list().every((job) => job.state === "ended"));
	await fake.host.jobs.spawn({ task: "Three." });
	assert.equal(records().length, 2);
});

test("a machine whose check fails has no room, said once until a check answers; a check under 2 minutes old is not made again", async (t) => {
	local(t, 1, 2 * GB);
	gpu(4, 8 * GB, "ssh: connect to host gpu port 22: Connection refused");
	const { fake, notices } = await load(t);
	const free = (name: string) => fake.call<Promise<number>>("resources.free", name);
	const said = "machine gpu: its room is unknown (ssh failed: ssh: connect to host gpu port 22: Connection refused); no job starts there until a check answers";
	assert.equal(await free("gpu"), 0);
	assert.deepEqual(notices(), [said]);
	fake.setNow(new Date(NOW.getTime() + 119_000));
	assert.equal(await free("gpu"), 0);
	assert.equal(sshCalls(), 1, "the check of 119 s ago is read, not made again");
	fake.setNow(new Date(NOW.getTime() + 120_000));
	assert.equal(await free("gpu"), 0);
	assert.equal(sshCalls(), 2, "one 120 s old is made again");
	assert.deepEqual(notices(), [said], "a failure after a failure is not said again");
	gpu(4, 8 * GB);
	fake.setNow(new Date(NOW.getTime() + 240_000));
	assert.equal(await free("gpu"), 7, "8 GB less 1 kept is 7 reservations of 1 GB; 3.5 cores of 0.5 is 7");
	assert.equal(await free("local"), 1);
	gpu(4, 8 * GB, "Host key verification failed.");
	fake.setNow(new Date(NOW.getTime() + 360_000));
	assert.equal(await free("gpu"), 0);
	assert.deepEqual(notices(), [said, "machine gpu: its room is unknown (ssh failed: Host key verification failed.); no job starts there until a check answers"]);
	writeFileSync(join(fake.host.folder, "machines", "gpu.json"), "{ broken");
	gpu(1, 2 * GB, "\n");
	rmSync(join(machines, "gpu", "fail"));
	assert.equal(await free("gpu"), 1, "a broken file is checked anew");
});

test("another machine that answers no numbers, or whose node is missing, has no room", async (t) => {
	gpu(1, 2 * GB);
	const { fake } = await load(t);
	writeFileSync(join(machines, "gpu", "free.json"), '{ "cores": 8, "load": "high" }\n');
	assert.equal(await fake.call<Promise<number>>("resources.free", "gpu"), 0);
	assert.equal(fake.collect<string>("coordinator.context")[0]?.split("\n")[1], 'gpu: no room, its check failed: node -e answered "{ \\"cores\\": 8, \\"load\\": \\"high\\" }", not cores, load and memory');
});

test("free cores are the cores less the CPU time in use over a second, not the load average, which counts waits on disk; another machine's node -e answers the same", async (t) => {
	local(t, CORES, 4 * GB);
	gpu(0, 0);
	writeFileSync(join(machines, "gpu", "real"), "");
	const { fake } = await load(t);
	const jobs = Math.min(3, 2 * CORES - 1);
	assert.equal(await fake.call<Promise<number>>("resources.free", "local"), jobs, "an idle machine with a load average of twice its cores");
	assert.equal(fake.collect<string>("coordinator.context")[0]?.split("\n")[0], `local: room for ${jobs} more job${jobs === 1 ? "" : "s"} (4.0 GB, ${CORES}.0 cores free)`);
	await fake.call<Promise<number>>("resources.free", "gpu");
	const there = JSON.parse(readFileSync(join(fake.host.folder, "machines", "gpu.json"), "utf8"));
	assert.deepEqual([there.cores, there.total, typeof there.load], [CORES, os.totalmem(), "number"], JSON.stringify(there));
});

test("the coordinator's context, arthur resources and /resources show one line per machine; arthur run checks local at its start, another machine at each machines round, with no ssh call of its own", async (t) => {
	local(t, 1, 3 * GB);
	gpu(2, 1 * GB);
	const { fake, plugin } = await load(t);
	assert.deepEqual(fake.collect<string>("coordinator.context"), ["local: no room, not checked yet\ngpu: no room, not checked yet"], "the context only reads");
	assert.equal(sshCalls(), 0);
	await plugin.start?.();
	t.after(() => plugin.stop?.());
	await until("local checked", () => existsSync(join(fake.host.folder, "machines", "local.json")));
	fake.collect("machines.round", new Map([["gpu", Promise.resolve({ free: readFileSync(join(machines, "gpu", "free.json"), "utf8") })]]));
	await until("gpu checked", () => existsSync(join(fake.host.folder, "machines", "gpu.json")));
	assert.equal(sshCalls(), 0, "gpu's numbers came with the round");
	const lines = "local: room for 1 more job (3.0 GB, 1.0 cores free)\ngpu: no room, short of 1.0 GB memory (1.0 GB, 2.0 cores free; keepFree 1.0 GB, 0.5 cores; a job reserves 1.0 GB, 0.5 cores)";
	assert.deepEqual(fake.collect<string>("coordinator.context"), [lines]);
	assert.equal(await fake.host.commands.route("/resources"), lines);
	assert.equal(await fake.host.commands.route("/resources AC0001"), "usage: /resources");
	const command = fake.commands.find((each) => each.name === "resources");
	const log = t.mock.method(console, "log", () => {});
	const error = t.mock.method(console, "error", () => {});
	assert.equal(await command?.run({ args: [], project: undefined }), undefined);
	assert.deepEqual(log.mock.calls.map((call) => call.arguments), [[lines]]);
	assert.equal(await command?.run({ args: ["AC0001", "more"], project: undefined }), 2);
	assert.deepEqual(error.mock.calls.map((call) => call.arguments), [["usage: arthur resources [<ticket id>]"]]);
	assert.deepEqual(told(fake), [], "room on local at the start's check and no refusal before it: nothing to tell");
});

test("a machines round is each listed machine's check: a spawn's check asked while it runs waits for it, not ssh nor the check before, and reads its numbers, or its reason", async (t) => {
	gpu(1, 2 * GB);
	const { fake, notices } = await load(t);
	const free = (name: string) => fake.call<Promise<number>>("resources.free", name);
	const said = Promise.withResolvers<{ readonly free: string } | { readonly error: string }>();
	fake.collect("machines.round", new Map([["gpu", said.promise]]));
	const asked = free("gpu");
	said.resolve({ free: JSON.stringify({ cores: 8, load: 4, free: 8 * GB, total: 16 * GB }) });
	assert.equal(await asked, 7, "the round's 8 GB and 4 cores free, less 1 GB and 0.5 cores kept, hold 7 reservations");
	// A minute on, the check above is fresh, but a round runs: the room waits for it.
	fake.setNow(new Date(NOW.getTime() + 60_000));
	const refused = "ssh gpu: arthur@gpu: Permission denied (publickey).";
	const next = Promise.withResolvers<{ readonly free: string } | { readonly error: string }>();
	fake.collect("machines.round", new Map([["gpu", next.promise]]));
	const during = free("gpu");
	next.resolve({ error: refused });
	assert.equal(await during, 0);
	assert.equal(fake.collect<string>("coordinator.context")[0]?.split("\n")[1], `gpu: no room, its check failed: ${refused}`);
	assert.deepEqual(notices(), [`machine gpu: its room is unknown (${refused}); no job starts there until a check answers`]);
	assert.equal(sshCalls(), 0, "no check of its own over ssh");
});

test("a round's check stands until twice its check.everySeconds, so a spawn between rounds makes no ssh call; a check of its own, or one whose cadence is hand-broken, stands 2 minutes", async (t) => {
	gpu(4, 8 * GB);
	const { fake } = await load(t);
	const free = (name: string) => fake.call<Promise<number>>("resources.free", name);
	const at = (seconds: number) => fake.setNow(new Date(NOW.getTime() + seconds * 1000));
	fake.collect("machines.round", new Map([["gpu", Promise.resolve({ free: JSON.stringify({ cores: 8, load: 6, free: 4 * GB, total: 16 * GB }) })]]), 300);
	assert.equal(await free("gpu"), 3, "the round's 4 GB and 2 cores free, less 1 GB and 0.5 cores kept");
	at(599);
	assert.equal(await free("gpu"), 3);
	assert.equal(sshCalls(), 0, "the round's check of 599 s ago is read, its rounds 300 s apart");
	at(600);
	assert.equal(await free("gpu"), 7, "made again over ssh: 8 GB and 4 cores free");
	assert.equal(sshCalls(), 1);
	at(719);
	assert.equal(await free("gpu"), 7);
	assert.equal(sshCalls(), 1, "its own check of 119 s ago is read");
	at(720);
	await free("gpu");
	assert.equal(sshCalls(), 2, "its own check of 120 s ago is made again");
	const file = join(fake.host.folder, "machines", "gpu.json");
	writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, "utf8")), everySeconds: "300" }));
	await free("gpu");
	assert.equal(sshCalls(), 3, "a hand-broken cadence is no check");
});

// The data of each `room-back` the plugin emitted.
const backs = (fake: { readonly emitted: readonly { readonly name: string; readonly data: unknown }[] }) => fake.emitted.filter((event) => event.name === "room-back").map((event) => event.data);

const AGAIN = "has room again, after a spawn or continue was refused there for lack of it: start what waits for it.";

test("a refusal for room is recorded once per machine until a machines round finds room there, which tells the coordinator once; a spawn's own check tells nothing", async (t) => {
	local(t, 0, 0);
	gpu(0, 0);
	const { fake } = await load(t);
	const refusals = () => fake.emitted.filter((event) => event.name === "room-refused").map((event) => event.data);
	// A machines round that finds gpu with this free CPU and memory; its room once the round's check is kept and told.
	const round = (freeCores: number, freeBytes: number) => {
		fake.collect("machines.round", new Map([["gpu", Promise.resolve({ free: JSON.stringify({ cores: 8, load: 8 - freeCores, free: freeBytes, total: 16 * GB }) })]]));
		return fake.call<Promise<number>>("resources.free", "gpu");
	};
	const spawn = () => fake.host.jobs.spawn({ task: "Go.", machine: "gpu" });
	assert.equal(await round(4, 8 * GB), 7);
	assert.deepEqual([told(fake), backs(fake)], [[], []], "room, and no refusal before it: nothing to tell");
	assert.equal(await round(0.5, 3 * GB), 0);
	await assert.rejects(spawn(), { message: /^refused by resources: no room on gpu for another job: .*; gpu: no room, short of 0\.5 cores .*; the coordinator is told once gpu has room again: spawn again then$/ });
	await assert.rejects(spawn(), { message: /no room on gpu/ });
	assert.deepEqual(refusals(), [{ machine: "gpu" }], "the second refusal records nothing new");
	assert.equal(await round(0.9, 3 * GB), 0);
	assert.deepEqual([told(fake), backs(fake)], [[], []], "a round that finds it still short tells nothing");
	assert.equal(await round(1, 2 * GB), 1, "exactly one reservation left");
	assert.deepEqual(told(fake), [`gpu ${AGAIN}\ngpu: room for 1 more job (2.0 GB, 1.0 cores free)`]);
	assert.deepEqual(backs(fake), [{ machine: "gpu" }], "one room-back with the message");
	assert.equal(await round(4, 8 * GB), 7);
	assert.deepEqual([told(fake).length, backs(fake).length], [1, 1], "no second message without a new refusal");
	// Short of memory this time: a refusal for any lack of room counts, and is a new record.
	assert.equal(await round(4, 1.5 * GB), 0);
	await assert.rejects(spawn(), { message: /; gpu: no room, short of 0\.5 GB memory / });
	assert.deepEqual(refusals(), [{ machine: "gpu" }, { machine: "gpu" }]);
	// Two minutes on, a check of its own over ssh, as a spawn makes it, finds room: the next round tells, not this one.
	gpu(4, 8 * GB);
	fake.setNow(new Date(NOW.getTime() + 120_000));
	assert.equal(await fake.call<Promise<number>>("resources.free", "gpu"), 7);
	assert.equal(sshCalls(), 1);
	assert.deepEqual([told(fake).length, backs(fake).length], [1, 1]);
	assert.equal(await round(2, 8 * GB), 3);
	assert.deepEqual(told(fake).slice(1), [`gpu ${AGAIN}\ngpu: room for 3 more jobs (8.0 GB, 2.0 cores free)`]);
	// A refusal another process recorded, `arthur spawn`'s, is its file: the next round here tells of it, and removes it.
	const record = join(fake.host.folder, "machines", "gpu.refused");
	writeFileSync(record, "");
	assert.equal(await round(2, 8 * GB), 3);
	assert.deepEqual([told(fake).length, backs(fake).length, existsSync(record)], [3, 3, false]);
});

test("arthur run's check of local tells the coordinator of the room there after a refusal, and emits room-back", async (t) => {
	local(t, 1, 2 * GB);
	gpu(0, 0);
	const { fake, plugin } = await load(t);
	await fake.host.jobs.spawn({ task: "One." });
	await assert.rejects(fake.host.jobs.spawn({ task: "Two." }), { message: /no room on local for another job: .*; reserved for 1 job started since the check\); gpu: / });
	assert.deepEqual(told(fake), []);
	await plugin.start?.();
	t.after(() => plugin.stop?.());
	// The start's check counts the first job in its numbers, which the fake `os` leaves at one reservation free.
	const said = await until("the coordinator told", () => (told(fake).length > 0 ? told(fake) : undefined));
	assert.deepEqual(said, [`local ${AGAIN}\nlocal: room for 1 more job (2.0 GB, 1.0 cores free)`]);
	assert.deepEqual(backs(fake), [{ machine: "local" }]);
});

// Each default `table` writes as a value, by its path, parsed as JSON when it parses; `words` are the paths of those written as
// words for a person, left out.
function valueDefaults(table: OptionTable, words: readonly string[]): Record<string, unknown> {
	const value = (text: string): unknown => {
		try {
			return JSON.parse(text);
		} catch {
			return text;
		}
	};
	return Object.fromEntries(everyOption(table).flatMap(({ path, entry }) => (entry.default === undefined || words.includes(path) ? [] : [[path, value(entry.default)]])));
}

test("each default the option table writes as a value is the one the code applies with nothing set", () => {
	const caps = ["perJob.cpu", "perJob.memory", "perFeature.budgetUsd", "perFeature.hours", "perFeature.cpu", "perFeature.memory"];
	const defaults = valueDefaults(table, [...caps, "keepFree.memory"]);
	assert.deepEqual(Object.keys(defaults), ["keepFree.cpu", "keepFree.disk"]);
	// Four free cores, a core per job: the room left out of keepFree is the room with its cpu at the table's default, and a core more kept free is one job less.
	const room = (keepFree: { cpu?: number }) => roomOf("local", sample(4, 0, 8 * GB), 0, { cpu: 1 }, keepFree).jobs;
	assert.deepEqual([room({}), room({ cpu: defaults["keepFree.cpu"] as number }), room({ cpu: 1 })], [4, 4, 3]);
	// 1 KiB of disk free: the table's default disk is no floor, as left out, and a floor of 1 MiB refuses it.
	const disk = (keepFree: { disk?: string | 0 }) => roomOf("local", { ...sample(4, 0, 8 * GB), disk: [{ path: "/", free: 1024 }] }, 0, {}, keepFree).jobs;
	assert.deepEqual([disk({}), disk({ disk: defaults["keepFree.disk"] as 0 }), disk({ disk: "1M" })], [Infinity, Infinity, 0]);
});
