import { chmodSync, existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";

// The daily cleanup of `prune.keepJobsDays` (spec/roadmap.md, entry 64), which the schedule plugin runs as manage's entry
// `manage.prune`: old ended jobs freed by the core's prune, and Arthur's temporary folders older than a day removed; the same
// removal of temporary folders, now, is `disk.reclaim` (AR0799). docs/manage.md, "The daily prune".

const DAY_MS = 86_400_000;
// What Arthur's temporary folders are named: `arthur-test-*` of the test kit, and every other one Arthur's code makes.
const OURS = /^arthur-/;
// A test kit's root, by the pid of the process that made it (test-env.ts in the core).
const KIT = /^arthur-test-(\d+)-[A-Za-z0-9]{6}$/;

type Removal = { readonly removed: number; readonly kept: readonly string[] };
// A process and what it uses: its working folder, its command line and its environment, one text each.
type User = { readonly pid: string; readonly uses: readonly string[] };

// Each folder right in `temp` named `arthur-*`, changed last before `before`, or a test kit's root whose process is gone at
// any age, removed with what is inside; a link is never followed. One user `uid` does not own, one a running process uses
// and one that cannot be removed whole, its closed folders opened, are kept, each with a line saying why.
function removeTemporary(temp: string, before: number, uid: number): Removal {
	const kept: string[] = [];
	let removed = 0;
	let users: readonly User[] | undefined;
	for (const name of readdirSync(temp).filter((each) => OURS.test(each))) {
		const path = join(temp, name);
		const stat = lstatSync(path, { throwIfNoEntry: false });
		const pid = KIT.exec(name)?.[1];
		if (stat === undefined || !stat.isDirectory() || (stat.mtimeMs >= before && (pid === undefined || alive(Number(pid))))) continue;
		if (stat.uid !== uid) {
			kept.push(`kept ${path}: user ${stat.uid} owns it, not Arthur's user ${uid}`);
			continue;
		}
		users ??= processes();
		const user = users.find(({ uses }) => uses.some((text) => names(text, path)));
		if (user !== undefined) {
			kept.push(`kept ${path}: process ${user.pid} uses it`);
			continue;
		}
		try {
			remove(path);
			removed++;
		} catch (error) {
			kept.push(`kept ${path}: ${(error as Error).message}`);
		}
	}
	return { removed, kept };
}

const count = (removed: number) => `removed ${removed} temporary folder${removed === 1 ? "" : "s"}`;

// Whether `text` names `path` or a path inside it: an occurrence not followed by a character of a longer name.
const names = (text: string, path: string) => text.split(path).slice(1).some((after) => !/^[\w.-]/.test(after));

// Each process this user may read; none without /proc.
function processes(): User[] {
	const read = (what: () => string) => {
		try {
			return what();
		} catch {
			return ""; // Gone since the listing, or another user's.
		}
	};
	const pids = existsSync("/proc") ? readdirSync("/proc").filter((name) => /^\d+$/.test(name)) : [];
	return pids.map((pid) => ({ pid, uses: [read(() => `${readlinkSync(`/proc/${pid}/cwd`)}/`), ...["cmdline", "environ"].map((file) => read(() => readFileSync(`/proc/${pid}/${file}`, "utf8")))] }));
}

// Whether process `pid` runs: another user's, which this one may not signal, does too.
function alive(pid: number): boolean {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

// `path` and all in it removed; when that fails, each folder in it a test closed (chmod 0, 500 or 555) is opened for its
// owner and the removal tried once more. No file's mode changes: a hard link's is its file's too.
function remove(path: string): void {
	try {
		rmSync(path, { recursive: true, force: true });
	} catch {
		reopen(path);
		rmSync(path, { recursive: true, force: true });
	}
}

// `folder` and each folder in it made rwx for its owner, top down; a link, a file or one that cannot be changed is left as it is.
function reopen(folder: string): void {
	try {
		if (!lstatSync(folder).isDirectory()) return;
		chmodSync(folder, 0o700);
		for (const entry of readdirSync(folder, { withFileTypes: true })) if (entry.isDirectory()) reopen(join(folder, entry.name));
	} catch {}
}

// A day ago, or earlier when a job in a run began its current run before that, so nothing a running job made is touched:
// `seconds` holds its runs so far, the current one up to now, so `now - seconds` is never after the current run began.
function cutoff(host: Pick<Host, "jobs" | "clock">): number {
	const now = host.clock.now().getTime();
	const running = new Set(host.jobs.running());
	const runs = host.jobs.list().flatMap((job) => (running.has(job.id) ? [now - job.seconds * 1000] : []));
	return Math.min(now - DAY_MS, ...runs);
}

// `disk.reclaim`: the daily cleanup's removal of the temporary folders, now; one line, how many it removed, and each kept
// folder's line printed as `manage: <line>`.
export function reclaim(host: Pick<Host, "jobs" | "clock">, temp: string, uid: number): string {
	const { removed, kept } = removeTemporary(temp, cutoff(host), uid);
	for (const line of kept) console.log(`manage: ${line}`);
	return `${count(removed)} of Arthur's from ${temp}`;
}

// The whole cleanup, each line printed as `manage: <line>`; `temp` is the system's temporary folder, `uid` Arthur's user. Each
// part runs even when the other fails; a failure is thrown after both, so the schedule says it.
export async function cleanup(host: Pick<Host, "jobs" | "clock">, keepDays: number, temp: string, uid: number): Promise<void> {
	const now = host.clock.now().getTime();
	const failed: string[] = [];
	const part = async (what: string, run: () => readonly string[] | Promise<readonly string[]>) => {
		try {
			for (const line of await run()) console.log(`manage: ${line}`);
		} catch (error) {
			failed.push(`${what}: ${(error as Error).message}`);
		}
	};
	await part("the prune of old jobs", async () => {
		// Ended `keepDays` days ago or longer, by when they took their state; a time that does not parse keeps the job.
		const ids = host.jobs.list().flatMap((job) => (job.state === "ended" && Date.parse(job.since) <= now - keepDays * DAY_MS ? [job.id] : []));
		return ids.length === 0 ? [] : (await host.jobs.prune(ids)).map((line) => `prune: ${line}`);
	});
	await part("the temporary folders", () => {
		const { removed, kept } = removeTemporary(temp, cutoff(host), uid);
		return removed === 0 ? kept : [`${count(removed)} of Arthur's from ${temp}`, ...kept];
	});
	if (failed.length > 0) throw new Error(failed.join("; "));
}
