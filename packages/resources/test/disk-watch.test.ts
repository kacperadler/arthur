import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { diskWatch } from "../src/disk-watch.ts";
import { resources } from "../src/resources.ts";

const NOW = new Date("2026-12-16T13:00:00Z");
const HOUR = 3_600_000;
const SLOTS = 10_000;
const KIB = 1_000_000;

// The fake `df` on PATH, for this file, each call noted in its log. `df -Pk <path>...` and `df -Pi <path>...` answer in
// POSIX `df -P` output, GNU's headers, from `<table>`: one row `<path>|<filesystem>|<used KiB>|<free KiB>|<used slots>|<free
// slots>|<mount point>` per path, a filesystem with no file slots `0` and `0`, which GNU df shows with a Use% of `-`; a path
// without one is refused as df does. `<dir>/garbage` is printed instead when it exists, and `<dir>/fail` makes it fail with
// that line. `du` is the system's, but in the test that puts its own on PATH.
const bin = temporaryFolder();
const dir = temporaryFolder();
const [dfLog, table] = [join(bin, "df.log"), join(dir, "table")];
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
	awk -F'|' -v path="$path" -v flag="$flag" '$1 == path { if (flag == "-Pk") { u = $3; f = $4 } else { u = $5; f = $6 } t = u + f; printf "%-14s %11d %9d %9d %5s %s\\n", $2, t, u, f, (t == 0 ? "-" : int((u * 100 + t - 1) / t) "%"), $7; found = 1 } END { exit !found }' '${table}' || { echo "df: $path: No such file or directory" >&2; exit 1; }
done
`,
	{ mode: 0o755 },
);
process.env.PATH = [bin, process.env.PATH].join(delimiter);
const dfCalls = () => (existsSync(dfLog) ? readFileSync(dfLog, "utf8").trim().split("\n") : []);

type Row = readonly [path: string, filesystem: string, space: number, slots: number, mount: string];
// The fake df's filesystems from now on: each path, its filesystem, the percent of its space and of its file slots used (of
// KIB KiB and SLOTS file slots; slots -1 for a filesystem with none), its mount point.
function disks(...rows: readonly Row[]): void {
	const line = ([path, filesystem, space, slots, mount]: Row) => {
		const [used, all] = slots < 0 ? [0, 0] : [(slots * SLOTS) / 100, SLOTS];
		return [path, filesystem, (space * KIB) / 100, KIB - (space * KIB) / 100, used, all - used, mount].join("|");
	};
	writeFileSync(table, rows.map((row) => `${line(row)}\n`).join(""));
	for (const file of ["garbage", "fail"]) rmSync(join(dir, file), { force: true });
}

// The watch on a fake host at NOW, with `channel.alert` and `disk.reclaim` provided by the test: each alert kept, each reclaim
// running `reclaimed` and answering its line. The home and the temporary folder lie on one filesystem, `/`, unless the test
// says otherwise; console.error's lines are kept.
function load(t: TestContext, duSeconds?: number) {
	rmSync(dfLog, { force: true });
	const fake = fakeHost({ name: "resources", now: NOW });
	const home = fake.host.jobs.home("local");
	const alerts: string[] = [];
	const state = { reclaims: 0, reclaimed: () => "removed 0 temporary folders" };
	fake.provide("channel.alert", (text: string) => void alerts.push(text));
	fake.provide("disk.reclaim", () => (state.reclaims++, state.reclaimed()));
	const errors = t.mock.method(console, "error", () => {});
	const lines = () => errors.mock.calls.map((call) => String(call.arguments[0]));
	const at = (space: number, slots: number) => disks([home, "/dev/sda1", space, slots, "/"], [tmpdir(), "/dev/sda1", space, slots, "/"]);
	const later = (ms: number) => fake.setNow(new Date(NOW.getTime() + ms));
	return { fake, home, alerts, state, lines, at, later, watch: diskWatch(fake.host, duSeconds) };
}

// A folder of `files` empty files, so `du --inodes` counts it `files + 1`.
function folder(path: string, files: number): string {
	mkdirSync(path, { recursive: true });
	for (let index = 0; index < files; index++) writeFileSync(join(path, `f${index}`), "");
	return path;
}

const ADVICE = "To free more: arthur prune --all (the ended jobs' worktrees and records), arthur docker sweep (Docker's leftovers).";

test("file slots past 85%: one alert after disk.reclaim, naming what fills, the free, what was removed and freed, the largest; 95% again, back under 80% once, the same alert once an hour", async (t) => {
	const { home, alerts, state, at, later, watch } = load(t);
	const big = folder(join(tmpdir(), "arthur-test-big"), 60);
	t.after(() => rmSync(big, { recursive: true }));
	folder(join(home, "jobs", "2026-12-16-worker-1"), 2);
	at(50, 84);
	await watch.tick();
	assert.deepEqual(alerts, [], "84%: nothing");
	assert.equal(state.reclaims, 0, "no reclaim without an alert");
	at(50, 86);
	state.reclaimed = () => (at(50, 80), "removed 1 temporary folder");
	await watch.tick();
	assert.equal(state.reclaims, 1);
	assert.deepEqual(alerts, [
		[
			"Disk filling: / has 86% of its file slots used, 1400 file slots free of 10000 file slots.",
			"Removed at once: removed 1 temporary folder; that freed 600 file slots, 80% used now.",
			`Largest: ${big} 61 file slots, ${join(home, "jobs")} 4 file slots.`,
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

test("space and file slots, each filesystem on its own: 85% exactly alerts and 84% not, a jump to 96% is one alert, a filesystem without file slots has space only; the consumers are the worktrees, the records and the resources.disk paths", async (t) => {
	const { fake, home, alerts, lines, later, watch } = load(t);
	const srv = folder(join(temporaryFolder(), "docker"), 1);
	const project = folder(join(temporaryFolder(), "web-shop"), 0);
	const worktrees = folder(join(project, "..", ".arthur-worktrees"), 3);
	fake.provide("resources.disk", () => [srv]);
	fake.provide("projects", () => [{ name: "web-shop", path: project, prefix: "WS" }]);
	const rows = (root: readonly [number, number], docker: number): Row[] => [[home, "/dev/sda1", ...root, "/"], [srv, "/dev/sdb1", docker, -1, "/srv"], [tmpdir(), "/dev/sda1", ...root, "/"]];
	disks(...rows([84, 50], 85));
	await watch.tick();
	assert.equal(alerts.length, 1);
	const [first = "", second = "", largest = ""] = alerts[0]?.split("\n") ?? [];
	assert.equal(first, "Disk filling: /srv has 85% of its space used, 0.1 GB free of 0.9 GB.");
	assert.equal(second, "Removed at once: removed 0 temporary folders; that freed 0 GB, 85% used now.");
	for (const path of [srv, worktrees, join(home, "jobs")].filter((each) => existsSync(each))) assert.ok(largest.includes(`${path} `), `${path} in ${largest}`);
	assert.deepEqual(dfCalls(), [`-Pk ${home} ${srv} ${tmpdir()}`, `-Pi ${home} ${srv} ${tmpdir()}`, `-Pk ${home} ${srv} ${tmpdir()}`, `-Pi ${home} ${srv} ${tmpdir()}`], "the home, each resources.disk path and the temporary folder, twice around the reclaim");
	disks(...rows([85, 96], 85));
	later(1);
	await watch.tick();
	assert.deepEqual(
		alerts.slice(1).map((alert) => alert.split("\n")[0]),
		["Disk filling: / has 85% of its space used, 0.1 GB free of 0.9 GB.", "Disk almost full: / has 96% of its file slots used, 400 file slots free of 10000 file slots."],
		"two kinds on one filesystem: one alert each, the jump to 96% only the 95% one",
	);
	assert.deepEqual(lines().filter((line) => !line.startsWith("resources: Disk ")), []);
});

test("df failing or answering what is no df -P output is said once until a watch works; a wrong resources.disk answer leaves the home and temporary folder watched; a reclaim or an alert that throws is one line", async (t) => {
	const { fake, home, alerts, lines, at, watch } = load(t);
	at(50, 50);
	writeFileSync(join(dir, "fail"), "df: /: Input/output error\n");
	await watch.tick();
	await watch.tick();
	writeFileSync(join(dir, "garbage"), "nothing here\nnor here\n");
	await watch.tick();
	writeFileSync(join(dir, "garbage"), "Filesystem Used\n/dev/sda1 1000 500 500 50% /\n");
	await watch.tick();
	at(50, 50);
	await watch.tick();
	writeFileSync(join(dir, "fail"), "df: /: Input/output error\n");
	await watch.tick();
	assert.deepEqual(lines(), [
		"resources: disk watch: df -Pk failed: df: /: Input/output error",
		'resources: disk watch: df -Pk answered "nothing here\\nnor here", not POSIX df -P output',
		'resources: disk watch: df -Pk answered "Filesystem Used\\n/dev/sda1 1000 500 500 50% /", not POSIX df -P output',
		"resources: disk watch: df -Pk failed: df: /: Input/output error",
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
			"resources: Disk filling: / has 86% of its space used, 0.1 GB free of 0.9 GB.",
			"resources: channel.alert of test failed: Discord answered 500",
			"resources: channel.alert of test failed: no main channel",
			'resources: disk watch: resources.disk answered "docker", not an absolute path',
		],
		"each once, the provider's wrong answer too",
	);
	assert.deepEqual(dfCalls().at(-1), `-Pi ${home} ${tmpdir()}`);
});

test("without disk.reclaim the alert says nothing was removed; a du cut after its limit is named, not waited for; a second tick while one runs does nothing", async (t) => {
	const fake = fakeHost({ name: "resources", now: NOW });
	const home = fake.host.jobs.home("local");
	const alerts: string[] = [];
	fake.provide("channel.alert", (text: string) => void alerts.push(text));
	t.mock.method(console, "error", () => {});
	writeFileSync(join(bin, "du"), "#!/bin/sh\nexec sleep 30\n", { mode: 0o755 });
	t.after(() => rmSync(join(bin, "du")));
	const big = folder(join(tmpdir(), "arthur-test-slow"), 1);
	t.after(() => rmSync(big, { recursive: true }));
	rmSync(dfLog, { force: true });
	disks([home, "/dev/sda1", 50, 90, "/"], [tmpdir(), "/dev/sda1", 50, 90, "/"]);
	const watch = diskWatch(fake.host, 1);
	await Promise.all([watch.tick(), watch.tick()]);
	assert.equal(alerts.length, 1);
	assert.deepEqual(alerts[0]?.split("\n").slice(1, 3), [
		"Removed at once: nothing, no plugin provides disk.reclaim; that freed 0 file slots, 90% used now.",
		`Largest: none found; not measured, du cut after 1 s: ${join(tmpdir(), "arthur-*")}${existsSync(join(home, "jobs")) ? `, ${join(home, "jobs")}` : ""}.`,
	]);
	assert.equal(dfCalls().length, 4, "one watch: df twice around the reclaim, the second tick none");
});

test("arthur run's start watches the disk at once", async (t) => {
	t.mock.method(console, "error", () => {});
	const fake = fakeHost({ name: "resources", options: {}, now: NOW });
	const home = fake.host.jobs.home("local");
	const alerts: string[] = [];
	fake.provide("channel.alert", (text: string) => void alerts.push(text));
	disks([home, "/dev/sda1", 50, 88, "/"], [tmpdir(), "/dev/sda1", 50, 88, "/"]);
	const plugin = resources({});
	await fake.setup(plugin);
	await plugin.start?.();
	await plugin.stop?.();
	await until("the alert", () => alerts.length === 1);
	assert.match(alerts[0] ?? "", /^Disk filling: \/ has 88% of its file slots used/);
});
