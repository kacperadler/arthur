import { existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { Host } from "@arthur/core/plugin";
import { diskGB, diskPaths } from "./machine-disk.ts";

// The disk watch (AR0799): every WATCH_SECONDS in `arthur run`, the space and the file slots (inodes) of each filesystem this
// machine's jobs write, its home, each `resources.disk` path and the temporary folder; one `channel.alert` per filesystem and
// kind at 85% and at 95%, after `disk.reclaim` (waited for at most RECLAIM_SECONDS) and with the largest consumers, and once
// back under 80%, the same alert at most once an hour: docs/resources.md, "Disk watch".

export const WATCH_SECONDS = 60;
const DF_SECONDS = 10;
const DU_SECONDS = 30;
const RECLAIM_SECONDS = 60;
const HOUR = 3_600_000;
// The consumers an alert names, the largest first.
const SHOWN = 5;

type Kind = "space" | "file slots";
// One filesystem's use of one kind, in bytes or file slots; `free` is df's Available, so `used + free` is what df's Use% counts.
type Use = { readonly mount: string; readonly kind: Kind; readonly used: number; readonly free: number };
type Group = { readonly label: string; readonly paths: readonly string[] };

const KINDS = [["space", "-Pk"], ["file slots", "-Pi"]] as const;
// A line of POSIX `df -P` (`-Pi`: inodes, used, free): filesystem, total, used, available, capacity, mount point.
const LINE = /^(.+?)\s+\d+\s+(\d+)\s+(\d+)\s+(?:\d+%|-)\s+(\/.*)$/;
const percent = (use: Use) => Math.floor((use.used * 100) / (use.used + use.free));
const amount = (kind: Kind, value: number) => (kind === "space" ? diskGB(value) : `${value} file slots`);
const stated = (use: Use) => `${use.mount} has ${percent(use)}% of its ${use.kind} used, ${amount(use.kind, use.free)} free of ${amount(use.kind, use.used + use.free)}`;
// The level a use stands at: 2 from 95%, 1 from 85%, 0 under 80%; from 80% to 85% the one it had.
const levelOf = (used: number, had: number) => (used >= 95 ? 2 : used >= 85 ? Math.max(had, 1) : used < 80 ? 0 : had);

// The use of each filesystem `paths` lie on, each once, both kinds; a filesystem with no file slots (btrfs, `0` of `0`) has a
// percent of them that is no number, which reaches no level. A line df answers that is no POSIX `df -P` line skips its
// filesystem for that kind, said in `skipped`.
async function measure(host: Host, paths: readonly string[]): Promise<{ readonly uses: Use[]; readonly skipped: string[] }> {
	const [uses, skipped] = [[] as Use[], [] as string[]];
	for (const [kind, flag] of KINDS) {
		const ran = await host.jobs.run("local", ["df", flag, ...paths], DF_SECONDS);
		if (ran.code !== 0) throw new Error(`df ${flag} failed: ${ran.stderr.trim().split("\n").at(-1) || `exit code ${ran.code}`}`);
		const seen = new Set<string>();
		const lines = ran.stdout.split("\n").filter((each) => each.trim() !== "" && !/^Filesystem\s/.test(each));
		if (lines.length !== paths.length) throw new Error(`df ${flag} answered ${JSON.stringify(ran.stdout.trim().slice(0, 80))}, not one line per path`);
		for (const line of lines) {
			const [, filesystem, used, free, mount] = LINE.exec(line) ?? [];
			if (mount === undefined) {
				skipped.push(`df ${flag} answered ${JSON.stringify(line.slice(0, 80))}, not a POSIX df -P line: its filesystem's ${kind} not watched`);
				continue;
			}
			const scale = kind === "space" ? 1024 : 1;
			if (!seen.has(`${filesystem} ${mount}`)) uses.push({ mount, kind, used: Number(used) * scale, free: Number(free) * scale });
			seen.add(`${filesystem} ${mount}`);
		}
	}
	return { uses, skipped };
}

// The largest consumers of `kind` in `groups`, one du per group, cut after `seconds`: "<path> <amount>", the largest first,
// then the groups du did not finish.
async function consumers(host: Host, kind: Kind, groups: readonly Group[], seconds: number): Promise<string> {
	const [found, cut] = [[] as (readonly [number, string])[], [] as string[]];
	const scale = kind === "space" ? 1024 : 1;
	await Promise.all(
		groups.map(async ({ label, paths }) => {
			const ran = await host.jobs.run("local", ["du", "-s", kind === "space" ? "-k" : "--inodes", ...paths], seconds);
			if (ran.code === null) return void cut.push(label);
			for (const [, size = "", path = ""] of ran.stdout.matchAll(/^(\d+)\t(.+)$/gm)) found.push([Number(size) * scale, path]);
		}),
	);
	const largest = found.sort(([a], [b]) => b - a).slice(0, SHOWN).map(([size, path]) => `${path} ${amount(kind, size)}`);
	return `${largest.join(", ") || "none found"}${cut.length === 0 ? "" : `; not measured, du cut after ${seconds} s: ${cut.join(", ")}`}`;
}

// `disk.reclaim`'s lines, each provider's, its failure as one; none when no plugin provides it.
async function reclaim(host: Host): Promise<string[]> {
	const answers = host.collectEach<unknown>("disk.reclaim");
	return Promise.all(answers.map((answer) => ("error" in answer ? Promise.reject(answer.error) : Promise.resolve(answer.value)).then(String, (error: Error) => `disk.reclaim of ${answer.plugin} failed: ${error.message}`)));
}

export function diskWatch(host: Host, duSeconds = DU_SECONDS) {
	const home = host.jobs.home("local");
	const [levels, sent] = [new Map<string, number>(), new Map<string, number>()];
	let [said, busy] = [new Set<string>(), false];
	let reclaiming: Promise<string[]> | undefined;
	// Each failure once, until a watch without it, so a broken df does not write a line a minute.
	const say = (lines: readonly string[]) => {
		for (const line of lines) if (!said.has(line)) console.error(`resources: disk watch: ${line}`);
		said = new Set(lines);
	};
	const projects = () => {
		try {
			return host.board.projects();
		} catch {
			// No project list (no projects plugin): no worktree folder to measure.
			return [];
		}
	};
	const groups = (disk: readonly string[]): Group[] => {
		const tmp = tmpdir();
		const worktrees = [...new Set(projects().map((project) => join(dirname(project.path), ".arthur-worktrees")))];
		const each = (paths: readonly string[]) => paths.filter((path) => existsSync(path)).map((path) => ({ label: path, paths: [path] }));
		const temporary = readdirSync(tmp).filter((name) => name.startsWith("arthur-")).map((name) => join(tmp, name));
		return [...(temporary.length === 0 ? [] : [{ label: join(tmp, "arthur-*"), paths: temporary }]), ...each([...worktrees, join(home, "jobs"), ...disk])];
	};
	// `disk.reclaim`'s lines, `undefined` after RECLAIM_SECONDS: the alert goes, the reclaim goes on, a later watch waits for it.
	const reclaimed = (): Promise<string[] | undefined> => {
		reclaiming ??= reclaim(host).finally(() => (reclaiming = undefined));
		const { promise: cut, resolve } = Promise.withResolvers<undefined>();
		const timer = setTimeout(resolve, RECLAIM_SECONDS * 1000);
		return Promise.race([reclaiming, cut]).finally(() => clearTimeout(timer));
	};
	const alert = (text: string) => {
		console.error(`resources: ${text.split("\n")[0]}`);
		for (const answer of host.collectEach<unknown>("channel.alert", text)) {
			const failed = (error: Error) => console.error(`resources: channel.alert of ${answer.plugin} failed: ${error.message}`);
			if ("error" in answer) failed(answer.error);
			else Promise.resolve(answer.value).catch(failed);
		}
	};
	// The lines `say` gets: a provider's wrong `resources.disk` answer, the watch going on with the home; each df line skipped.
	const watch = async (): Promise<string[]> => {
		const named = await diskPaths(host, "local").catch((error: Error) => ({ error: error.message }));
		const paths = [...new Set(["error" in named ? home : named, tmpdir()].flat())].filter((path) => existsSync(path));
		const { uses, skipped } = await measure(host, paths);
		const now = host.clock.now().getTime();
		const due = uses.flatMap((use) => {
			const key = `${use.mount} ${use.kind}`;
			const had = levels.get(key) ?? 0;
			const level = levelOf(percent(use), had);
			return level === had || now - (sent.get(`${key} ${level}`) ?? -Infinity) < HOUR ? [] : [{ use, key, level }];
		});
		const rising = due.filter(({ level }) => level > 0);
		const removed = rising.length === 0 ? [] : await reclaimed();
		// Once a level rose its alert goes, whatever fails after the first df: what failed is "not measured", with why.
		const again = rising.length === 0 ? [] : removed === undefined ? `reclaim still running after ${RECLAIM_SECONDS} s` : await measure(host, paths).then(({ uses }) => uses, (error: Error) => error.message);
		const kinds = [...new Set(rising.map(({ use }) => use.kind))];
		const disk = "error" in named ? [] : named.slice(1);
		const largest = new Map(kinds.map((kind) => [kind, Promise.try(() => consumers(host, kind, groups(disk), duSeconds)).catch((error: Error) => `not measured: ${error.message}`)]));
		for (const { use, key, level } of due) {
			levels.set(key, level);
			sent.set(`${key} ${level}`, now);
			if (level === 0) {
				alert(`Disk back under 80%: ${stated(use)}.`);
				continue;
			}
			const later = typeof again === "string" ? undefined : again.find((each) => each.mount === use.mount && each.kind === use.kind);
			const freed = later === undefined ? `what that freed not measured${typeof again === "string" ? `: ${again}` : ""}` : `that freed ${amount(use.kind, Math.max(0, later.free - use.free))}, ${percent(later)}% used now`;
			alert(
				[
					`Disk ${level === 2 ? "almost full" : "filling"}: ${stated(use)}.`,
					`Removed at once: ${removed === undefined ? "no answer yet" : removed.join("; ") || "nothing, no plugin provides disk.reclaim"}; ${freed}.`,
					`Largest: ${await largest.get(use.kind)}.`,
					"To free more: arthur prune --all (the ended jobs' worktrees and records), arthur docker sweep (Docker's leftovers).",
				].join("\n"),
			);
		}
		return ["error" in named ? [named.error] : [], skipped].flat();
	};
	return {
		// One watch, none while the one before still runs (its reclaim waited for up to RECLAIM_SECONDS, its du DU_SECONDS).
		async tick(): Promise<void> {
			if (busy) return;
			busy = true;
			await watch().then(say, (error: Error) => say([error.message])).finally(() => (busy = false));
		},
	};
}
