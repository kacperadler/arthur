import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { diskWatch } from "../src/disk-watch.ts";
import { resources } from "../src/resources.ts";

const NOW = new Date("2026-12-16T13:00:00Z");
const HOUR = 3_600_000;
const SLOTS = 10_000;
// A hair under 100 GB in the KiB df answers, so each free space is a hair under its tenth: a KiB of 1023 or 1025 bytes shows.
const KIB = 100 * 2 ** 20 - 100;
// A GB in KiB.
const GB = 2 ** 20;

// The fake `df` and `du` on PATH, for this file, each df call noted in its log. `df -Pk <path>...` and `df -Pi <path>...`
// answer in POSIX `df -P` output, GNU's headers, from `<table>`: one row `<path>|<filesystem>|<used KiB>|<free KiB>|<used
// slots>|<free slots>|<mount point>` per path, a filesystem with no file slots `0` and `0`, which GNU df shows with a Use% of
// `-`, and one whose slots are `-` and `-` a line of dashes no POSIX df prints; a path without one is refused as df does.
// `<dir>/garbage` is printed instead when it exists, and `<dir>/fail` makes it
// fail with that line. `du -s -k <path>...` and `du -s --inodes <path>...` answer as GNU du, `<size>\t<path>` a line, from
// `<dir>/sizes`, rows `<path>|<KiB>|<file slots>`; a path without one is said on stderr and fails the exit code at the end,
// the others answered; with `<dir>/slow`, it hangs.
const bin = temporaryFolder();
const dir = temporaryFolder();
const [dfLog, table, sizes] = [join(bin, "df.log"), join(dir, "table"), join(dir, "sizes")];
writeFileSync(
	join(bin, "df"),
	`#!/bin/sh
printf '%s\\n' "$*" >> '${dfLog}'
flag=$1
shift
if [ -e '${dir}/garbage' ]; then cat '${dir}/garbage'; exit 0; fi
if [ -e '${dir}/fail' ]; then cat '${dir}/fail' >&2; exit 1; fi
case $flag in
-Pk) echo 'Filesystem     1024-blocks      Used Available Capacity Mounted on';;
-Pi) echo 'Filesystem      Inodes   IUsed   IFree IUse% Mounted on';;
*) echo "df: invalid option $flag" >&2; exit 1;;
esac
for path do
	awk -F'|' -v path="$path" -v flag="$flag" '$1 == path { if (flag == "-Pk") { u = $3; f = $4 } else { u = $5; f = $6 } t = u + f; if (u == "-") printf "%s - - - - %s\\n", $2, $7; else printf "%-14s %11d %9d %9d %5s %s\\n", $2, t, u, f, (t == 0 ? "-" : int((u * 100 + t - 1) / t) "%"), $7; found = 1 } END { exit !found }' '${table}' || { echo "df: $path: No such file or directory" >&2; exit 1; }
done
`,
	{ mode: 0o755 },
);
writeFileSync(
	join(bin, "du"),
	`#!/bin/sh
if [ -e '${dir}/slow' ]; then exec sleep 30; fi
[ "$1" = -s ] || { echo "du: expected -s, got $1" >&2; exit 1; }
case $2 in -k) column=2;; --inodes) column=3;; *) echo "du: unrecognized option '$2'" >&2; exit 1;; esac
shift 2
status=0
for path do
	awk -F'|' -v path="$path" -v column="$column" '$1 == path { printf "%d\\t%s\\n", $column, $1; found = 1 } END { exit !found }' '${sizes}' || { echo "du: cannot access '$path': No such file or directory" >&2; status=1; }
done
exit $status
`,
	{ mode: 0o755 },
);
process.env.PATH = [bin, process.env.PATH].join(delimiter);
const dfCalls = () => (existsSync(dfLog) ? readFileSync(dfLog, "utf8").trim().split("\n") : []);

type Row = readonly [path: string, filesystem: string, space: number, slots: number, mount: string];
// The fake df's filesystems from now on: each path, its filesystem, the percent of its space and of its file slots used (of
// KIB KiB and SLOTS file slots; slots -1 for a filesystem with none, -2 for the line of dashes), its mount point.
function disks(...rows: readonly Row[]): void {
	const line = ([path, filesystem, space, slots, mount]: Row) => {
		const [used, free] = slots === -2 ? ["-", "-"] : slots < 0 ? [0, 0] : [(slots * SLOTS) / 100, SLOTS - (slots * SLOTS) / 100];
		return [path, filesystem, (space * KIB) / 100, KIB - (space * KIB) / 100, used, free, mount].join("|");
	};
	writeFileSync(table, rows.map((row) => `${line(row)}\n`).join(""));
	for (const file of ["garbage", "fail"]) rmSync(join(dir, file), { force: true });
}

// The fake du's sizes from now on, each a folder made for it: its path, its KiB, its file slots.
function folders(...rows: readonly (readonly [path: string, kib: number, slots: number])[]): void {
	for (const [path] of rows) mkdirSync(path, { recursive: true });
	writeFileSync(sizes, rows.map((row) => `${row.join("|")}\n`).join(""));
}

// The watch on a fake host at NOW, with `channel.alert` and `disk.reclaim` provided by the test: each alert kept, each reclaim
// running `reclaimed` and answering its line. The home and the temporary folder lie on one filesystem, `/`, unless the test
// says otherwise; console.error's lines are kept.
function load(t: TestContext, duSeconds?: number) {
	rmSync(dfLog, { force: true });
	const fake = fakeHost({ name: "resources", now: NOW });
	const home = fake.host.jobs.home("local");
	const alerts: string[] = [];
	const state = { reclaims: 0, reclaimed: (): string | Promise<string> => "removed 0 temporary folders" };
	fake.provide("channel.alert", (text: string) => void alerts.push(text));
	fake.provide("disk.reclaim", () => (state.reclaims++, state.reclaimed()));
	const errors = t.mock.method(console, "error", () => {});
	const lines = () => errors.mock.calls.map((call) => String(call.arguments[0]));
	const at = (space: number, slots: number) => disks([home, "/dev/sda1", space, slots, "/"], [tmpdir(), "/dev/sda1", space, slots, "/"]);
	const later = (ms: number) => fake.setNow(new Date(NOW.getTime() + ms));
	return { fake, home, alerts, state, lines, at, later, watch: diskWatch(fake.host, duSeconds) };
}

// Folders `arthur-<name>` in the temporary folder, removed at the test's end.
function temporary(t: TestContext, ...names: readonly string[]): string[] {
	const paths = names.map((name) => join(tmpdir(), `arthur-${name}`));
	t.after(() => paths.forEach((path) => rmSync(path, { recursive: true, force: true })));
	return paths;
}

// The timers set for more than 30 s (df's and du's limits are 10 s and 30 s), kept instead of started: each its limit and a
// call that fires it.
function heldTimers(t: TestContext): { readonly ms: number; readonly fire: () => void }[] {
	const held: { readonly ms: number; readonly fire: () => void }[] = [];
	const start = globalThis.setTimeout;
	const hold = (fn: (...args: unknown[]) => void, ms: number, ...args: unknown[]) => (ms > 30_000 ? void held.push({ ms, fire: () => fn(...args) }) : start(fn, ms, ...args));
	t.mock.method(globalThis, "setTimeout", hold as typeof start);
	return held;
}

const ADVICE = "To free more: arthur prune --all (the ended jobs' worktrees and records), arthur docker sweep (Docker's leftovers).";

test("file slots past 85%: one alert after disk.reclaim, naming what fills, the free, what was removed and freed, the largest; 95% again, back under 80% once, the same alert once an hour", async (t) => {
	const { home, alerts, state, at, later, watch } = load(t);
	const [big] = temporary(t, "test-big");
	folders([big ?? "", 1, 1_700_000], [join(home, "jobs"), 2, 2304]);
	at(50, 84);
	await watch.tick();
	assert.deepEqual(alerts, [], "84%: nothing");
	assert.equal(state.reclaims, 0, "no reclaim without an alert");
	assert.equal(dfCalls().length, 2, "and no second df");
	at(50, 86);
	state.reclaimed = () => (at(50, 80), "removed 1 temporary folder");
	await watch.tick();
	assert.equal(state.reclaims, 1);
	assert.deepEqual(alerts, [
		[
			"Disk filling: / has 86% of its file slots used, 1400 file slots free of 10000 file slots.",
			"Removed at once: removed 1 temporary folder; that freed 600 file slots, 80% used now.",
			`Largest: ${big} 1700000 file slots, ${join(home, "jobs")} 2304 file slots.`,
			ADVICE,
		].join("\n"),
	]);
	state.reclaimed = () => "removed 0 temporary folders";
	for (const slots of [80, 87, 94]) {
		at(50, slots);
		await watch.tick();
	}
	assert.equal(alerts.length, 1, "80%, 87%, 94%: nothing more");
	at(50, 95);
	await watch.tick();
	assert.equal(alerts.length, 2);
	assert.match(alerts[1] ?? "", /^Disk almost full: \/ has 95% of its file slots used, 500 file slots free of 10000 file slots\.\nRemoved at once: removed 0 temporary folders; that freed 0 file slots, 95% used now\./);
	for (const slots of [86, 80]) {
		at(50, slots);
		await watch.tick();
	}
	assert.equal(alerts.length, 2, "from 95% down to 80%: nothing");
	at(50, 79);
	await watch.tick();
	assert.deepEqual(alerts.slice(2), ["Disk back under 80%: / has 79% of its file slots used, 2100 file slots free of 10000 file slots."]);
	at(50, 86);
	later(HOUR - 1);
	await watch.tick();
	assert.equal(alerts.length, 3, "the 85% alert again within the hour: nothing");
	assert.equal(state.reclaims, 2, "and no reclaim for it");
	later(HOUR);
	await watch.tick();
	assert.equal(alerts.length, 4, "an hour after it: again");
	assert.match(alerts[3] ?? "", /^Disk filling: \/ has 86% of its file slots/);
	await watch.tick();
	assert.equal(alerts.length, 4, "still at 86%: nothing");
});

test("space and file slots, each filesystem on its own: 85% exactly alerts and 84% not, a jump to 96% is one alert, a filesystem without file slots has space only; the five largest of the temporary folders' arthur-*, worktrees, records and resources.disk paths; a path not there is left out", async (t) => {
	const { fake, home, alerts, state, lines, later, watch } = load(t);
	const [srv, project, gone] = [join(temporaryFolder(), "docker"), join(temporaryFolder(), "web-shop"), join(temporaryFolder(), "gone")];
	const [worktrees, jobs, other] = [join(project, "..", ".arthur-worktrees"), join(home, "jobs"), join(tmpdir(), "other-cache")];
	t.after(() => rmSync(other, { recursive: true }));
	const [a, b, c, d] = temporary(t, "test-a", "test-b", "test-c", "test-d") as [string, string, string, string];
	// 7 GB exactly, and a hair under 6.1 GB: a KiB of 1023 or 1025 bytes shows in the tenth. The largest, not arthur-*, is not measured.
	folders([other, 9 * GB, 90], [srv, 7 * GB, 70], [a, 6_396_128, 60], [b, 5 * GB, 50], [jobs, 4 * GB, 40], [worktrees, 3 * GB, 30], [c, 2 * GB, 20], [d, 1 * GB, 10], [project, 0, 0]);
	fake.provide("resources.disk", () => [srv, gone]);
	fake.provide("projects", () => [{ name: "web-shop", path: project, prefix: "WS" }]);
	const rows = (root: readonly [number, number], docker: number): Row[] => [[home, "/dev/sda1", ...root, "/"], [srv, "/dev/sdb1", docker, -1, "/srv"], [tmpdir(), "/dev/sda1", ...root, "/"]];
	disks(...rows([84, 50], 85));
	await watch.tick();
	assert.deepEqual(alerts, [
		[
			"Disk filling: /srv has 85% of its space used, 14.9 GB free of 99.9 GB.",
			"Removed at once: removed 0 temporary folders; that freed 0 GB, 85% used now.",
			`Largest: ${srv} 7 GB, ${a} 6 GB, ${b} 5 GB, ${jobs} 4 GB, ${worktrees} 3 GB.`,
			ADVICE,
		].join("\n"),
	]);
	assert.deepEqual(dfCalls(), [`-Pk ${home} ${srv} ${tmpdir()}`, `-Pi ${home} ${srv} ${tmpdir()}`, `-Pk ${home} ${srv} ${tmpdir()}`, `-Pi ${home} ${srv} ${tmpdir()}`], "the home, each resources.disk path there and the temporary folder, twice around the reclaim");
	disks(...rows([85, 96], 85));
	later(1);
	await watch.tick();
	assert.deepEqual(
		alerts.slice(1).map((alert) => alert.split("\n")[0]),
		["Disk filling: / has 85% of its space used, 14.9 GB free of 99.9 GB.", "Disk almost full: / has 96% of its file slots used, 400 file slots free of 10000 file slots."],
		"two kinds on one filesystem: one alert each, the jump to 96% only the 95% one",
	);
	assert.equal(alerts[2]?.split("\n")[2], `Largest: ${srv} 70 file slots, ${a} 60 file slots, ${b} 50 file slots, ${jobs} 40 file slots, ${worktrees} 30 file slots.`);
	disks(...rows([85, 96], 95));
	later(2);
	await watch.tick();
	assert.equal(alerts[3]?.split("\n")[0], "Disk almost full: /srv has 95% of its space used, 4.9 GB free of 99.9 GB.");
	disks(...rows([85, 96], 90));
	later(HOUR + 2);
	await watch.tick();
	assert.equal(alerts.length, 4, "down from 95% to 90%, past the hour of the 85% alert: nothing");
	assert.equal(state.reclaims, 3, "and no reclaim");
	assert.deepEqual(lines().filter((line) => !line.startsWith("resources: Disk ")), []);
});

test("df failing or answering what is no df -P output is said once until a watch works; a wrong resources.disk answer leaves the home and temporary folder watched; a reclaim or an alert that throws is one line", async (t) => {
	const { fake, home, alerts, lines, at, watch } = load(t);
	at(50, 50);
	writeFileSync(join(dir, "fail"), "df: warning: one mount point is stale\ndf: /: Input/output error\n");
	await watch.tick();
	await watch.tick();
	writeFileSync(join(dir, "garbage"), `${"x".repeat(100)}\n`);
	await watch.tick();
	writeFileSync(join(dir, "garbage"), "Filesystem Used\n/dev/sda1 1000 500 500 50% /\n");
	await watch.tick();
	at(50, 50);
	await watch.tick();
	writeFileSync(join(dir, "fail"), "");
	await watch.tick();
	assert.deepEqual(lines(), [
		"resources: disk watch: df -Pk failed: df: /: Input/output error",
		`resources: disk watch: df -Pk answered "${"x".repeat(80)}", not one line per path`,
		'resources: disk watch: df -Pk answered "Filesystem Used\\n/dev/sda1 1000 500 500 50% /", not one line per path',
		"resources: disk watch: df -Pk failed: exit code 1",
	]);
	assert.deepEqual(alerts, []);
	fake.provide("resources.disk", () => "docker");
	at(86, 50);
	fake.provide("disk.reclaim", () => {
		throw new Error("EACCES");
	});
	fake.provide("channel.alert", () => Promise.reject(new Error("Discord answered 500")));
	fake.provide("channel.alert", () => {
		throw new Error("no main channel");
	});
	await watch.tick();
	await watch.tick();
	assert.equal(alerts.length, 1, "the first channel.alert got it");
	assert.match(alerts[0] ?? "", /^Disk filling: \/ has 86% of its space used, .*\nRemoved at once: removed 0 temporary folders; disk.reclaim of test failed: EACCES; that freed 0 GB/);
	await until("the failed alert said", () => lines().includes("resources: channel.alert of test failed: Discord answered 500"));
	assert.deepEqual(
		lines().slice(4).toSorted(),
		[
			"resources: Disk filling: / has 86% of its space used, 13.9 GB free of 99.9 GB.",
			"resources: channel.alert of test failed: Discord answered 500",
			"resources: channel.alert of test failed: no main channel",
			'resources: disk watch: resources.disk answered "docker", not an absolute path',
		],
		"each once, the provider's wrong answer too",
	);
	assert.deepEqual(dfCalls().at(-1), `-Pi ${home} ${tmpdir()}`);
});

test("a df line that is no POSIX df -P line skips its filesystem for that kind, said once on stderr; every other filesystem and kind is still watched", async (t) => {
	const { fake, home, alerts, lines, watch } = load(t);
	const srv = join(temporaryFolder(), "docker");
	mkdirSync(srv);
	fake.provide("resources.disk", () => [srv]);
	const odd = `fuse.${"x".repeat(90)}`;
	disks([home, "/dev/sda1", 50, 90, "/"], [tmpdir(), "/dev/sda1", 50, 90, "/"]);
	// 86 GB used and 14 GB free exactly, so a KiB of 1023 bytes shows in the tenth; its file slots a line of dashes.
	appendFileSync(table, `${srv}|${odd}|${86 * GB}|${14 * GB}|-|-|/srv\n`);
	await watch.tick();
	await watch.tick();
	assert.deepEqual(
		alerts.map((alert) => alert.split("\n")[0]),
		["Disk filling: /srv has 86% of its space used, 14 GB free of 100 GB.", "Disk filling: / has 90% of its file slots used, 1000 file slots free of 10000 file slots."],
	);
	assert.deepEqual(
		lines().filter((line) => !line.startsWith("resources: Disk ")),
		[`resources: disk watch: df -Pi answered "${odd.slice(0, 80)}", not a POSIX df -P line: its filesystem's file slots not watched`],
	);
});

test("once a level rose its alert goes with what failed after the first df not measured, and the level is kept: no second alert or reclaim at the next watch", async (t) => {
	const { alerts, state, lines, at, watch } = load(t);
	const file = join(temporaryFolder(), "tmp");
	writeFileSync(file, "");
	const saved = process.env.TMPDIR;
	process.env.TMPDIR = file;
	t.after(() => (process.env.TMPDIR = saved));
	at(50, 90);
	state.reclaimed = () => (writeFileSync(join(dir, "fail"), "df: /: Input/output error\n"), "removed 0 temporary folders");
	await watch.tick();
	assert.equal(alerts.length, 1);
	const [, removed, largest] = alerts[0]?.split("\n") ?? [];
	assert.equal(removed, "Removed at once: removed 0 temporary folders; what that freed not measured: df -Pk failed: df: /: Input/output error.");
	assert.equal(largest, `Largest: not measured: ENOTDIR: not a directory, scandir '${file}'.`);
	at(50, 90);
	state.reclaimed = () => "removed 0 temporary folders";
	await watch.tick();
	assert.equal(alerts.length, 1, "the level was kept");
	assert.equal(state.reclaims, 1);
	assert.deepEqual(lines(), ["resources: Disk filling: / has 90% of its file slots used, 1000 file slots free of 10000 file slots."]);
});

test("a reclaim not answered within 60 s holds no alert: it goes with what that freed not measured, the level is kept, and a watch while that reclaim runs starts none beside it but waits for it again", async (t) => {
	const { alerts, state, at, watch } = load(t);
	const held = heldTimers(t);
	const answer = Promise.withResolvers<string>();
	state.reclaimed = () => answer.promise;
	at(50, 90);
	const ticking = watch.tick();
	await until("the reclaim's limit", () => held.length === 1);
	assert.deepEqual(held.map(({ ms }) => ms), [60_000]);
	held[0]?.fire();
	await ticking;
	assert.deepEqual(alerts[0]?.split("\n").slice(0, 2), [
		"Disk filling: / has 90% of its file slots used, 1000 file slots free of 10000 file slots.",
		"Removed at once: no answer yet; what that freed not measured: reclaim still running after 60 s.",
	]);
	assert.equal(dfCalls().length, 2, "no df again while the reclaim runs");
	await watch.tick();
	assert.equal(alerts.length, 1, "the level was kept");
	at(90, 90);
	const again = watch.tick();
	await until("the second watch's limit", () => held.length === 2);
	assert.equal(state.reclaims, 1, "no reclaim beside the running one");
	answer.resolve("removed 2 temporary folders");
	await again;
	assert.deepEqual(alerts[1]?.split("\n").slice(0, 2), [
		"Disk filling: / has 90% of its space used, 9.9 GB free of 99.9 GB.",
		"Removed at once: removed 2 temporary folders; that freed 0 GB, 90% used now.",
	]);
	at(90, 96);
	state.reclaimed = () => "removed 0 temporary folders";
	await watch.tick();
	assert.equal(state.reclaims, 2, "once it answered, the next rise reclaims again");
	assert.equal(alerts.length, 3);
});

test("without disk.reclaim the alert says nothing was removed; a du cut after its limit is named, not waited for; a second tick while one runs does nothing", async (t) => {
	const fake = fakeHost({ name: "resources", now: NOW });
	const home = fake.host.jobs.home("local");
	const alerts: string[] = [];
	fake.provide("channel.alert", (text: string) => void alerts.push(text));
	t.mock.method(console, "error", () => {});
	writeFileSync(join(dir, "slow"), "");
	t.after(() => rmSync(join(dir, "slow")));
	const [slow] = temporary(t, "test-slow");
	folders([slow ?? "", 1, 1], [join(home, "jobs"), 1, 1]);
	rmSync(dfLog, { force: true });
	disks([home, "/dev/sda1", 50, 90, "/"], [tmpdir(), "/dev/sda1", 50, 90, "/"]);
	const watch = diskWatch(fake.host, 1);
	await Promise.all([watch.tick(), watch.tick()]);
	assert.equal(alerts.length, 1);
	assert.deepEqual(alerts[0]?.split("\n").slice(1, 3), [
		"Removed at once: nothing, no plugin provides disk.reclaim; that freed 0 file slots, 90% used now.",
		`Largest: none found; not measured, du cut after 1 s: ${join(tmpdir(), "arthur-*")}, ${join(home, "jobs")}.`,
	]);
	assert.equal(dfCalls().length, 4, "one watch: df twice around the reclaim, the second tick none");
});

test("arthur run's start watches the disk at once, then every 60 seconds, beside the 60-second check of local's room", async (t) => {
	t.mock.method(console, "error", () => {});
	const fake = fakeHost({ name: "resources", options: {}, now: NOW });
	const home = fake.host.jobs.home("local");
	const alerts: string[] = [];
	fake.provide("channel.alert", (text: string) => void alerts.push(text));
	rmSync(dfLog, { force: true });
	disks([home, "/dev/sda1", 50, 88, "/"], [tmpdir(), "/dev/sda1", 50, 88, "/"]);
	const plugin = resources({});
	await fake.setup(plugin);
	const timers = t.mock.method(globalThis, "setInterval");
	await plugin.start?.();
	t.after(() => plugin.stop?.());
	await until("the alert", () => alerts.length === 1);
	assert.match(alerts[0] ?? "", /^Disk filling: \/ has 88% of its file slots used/);
	const every = timers.mock.calls.map((call) => call.arguments[1]);
	assert.deepEqual(every, [10_000, 60_000, 60_000], "the feature caps' sweep, local's room, the disk watch");
	const sample = join(fake.host.folder, "machines", "local.json");
	await until("local's first check", () => existsSync(sample));
	fake.setNow(new Date(NOW.getTime() + 60_000));
	const [, check, watch] = timers.mock.calls.map((call) => call.arguments[0] as () => void);
	check?.();
	await until("local checked again", () => JSON.parse(readFileSync(sample, "utf8")).at === "2026-12-16T13:01:00.000Z");
	const watched = dfCalls().length;
	watch?.();
	await until("the disk watched again", () => dfCalls().length === watched + 2);
});
