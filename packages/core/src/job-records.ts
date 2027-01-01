import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { FEATURE, taskTickets } from "./board-jobs.ts";
import type { Clock } from "./clock.ts";
import type { Bus } from "./events.ts";
import { checkConfig } from "./git-config.ts";
import { onUser, steerJob, stopJob, wrappers } from "./job-control.ts";
import type { CleanupJob } from "./job-cleanup.ts";
import { type Machine, ssh, sshAsync } from "./job-machine.ts";
import { unpruned } from "./job-sandbox.ts";
import { blockJob, current, field, ID, inRun, jobIds, moveJob, STATES, told } from "./job-state.ts";
import { syncMachine } from "./machine-sync.ts";
import { type Usage, usageOf } from "./run-record.ts";
import { processTable } from "./process-table.ts";

// Every project's job records `<home>/jobs/<id>/`: docs/commands/jobs.md, prune.md and stopall.md.

// An ended job as a plugin's `jobs.keep` gets it; `branch` is empty for a read-only kind.
export type FinishedJob = { readonly [key in "id" | "kind" | "project" | "task" | "state" | "reason" | "branch" | "worktree"]: string };
// A job as `host.jobs.list()` gives it, in any state; `tickets` are the paths its task names on `Ticket:`, `hold` empty unless held,
// `machine` the one it runs on, `local` for a record that names none; `since` when it took its state (ISO 8601); `thinking` its level, empty for the agent's
// default; `cost` and `budget` its files (USD), `usage` its file per model, `{}` when missing or broken; `seconds` the time it spent in a run, the current one up to now.
export type JobRecord = { readonly [key in "id" | "kind" | "project" | "state" | "reason" | "hold" | "since" | "branch" | "machine" | "thinking" | "cost" | "budget"]: string } & { readonly tickets: readonly string[]; readonly seconds: number; readonly usage: Usage };

// The full id of the one job `query` names; refused when none or several match, naming them.
export function findJob(home: string, query: string): string {
	const found = jobIds(home).filter((id) => id === query || id.endsWith(`-${query}`));
	if (found.length === 1) return found[0] ?? "";
	if (found.length === 0) throw new Error(`${query}: no such job in ${join(home, "jobs")}`);
	throw new Error(`${query} matches ${found.length} jobs: ${found.join(", ")}; name one by its full id`);
}

// `sweep` ends a working or idle job whose wrapper and agent are both gone, on this sweep and the one before. `there` is the
// machine of a job on another one, where `stop`, `steer` and `prune` run through `arthur remote-job` (spec/roadmap.md, entry
// 22); a machine that does not answer refuses them, naming it. `checkout` names a project's checkout now, which `prune` checks a record
// against; `cleanup` runs the plugins' `jobs.cleanup` on a job right before its worktree goes.
export function jobUpkeep(home: string, time: Clock, bus: Bus, keep: (job: FinishedJob) => readonly unknown[], there: (id: string) => Machine | undefined, checkout: (project: string) => string, cleanup: (job: CleanupJob) => Promise<string[]>) {
	let gone = new Set<string>();
	// A job there blocked on the user, its run over, is no longer copied from there: its state here is the one that counts, and it ends here.
	const stop = async (id: string): Promise<string> => {
		const machine = there(id);
		if (machine === undefined || onUser(current(home, id))) return stopJob(home, id, bus);
		const line = (await sshAsync(machine, ["arthur", "remote-job", "stop", machine.home, id])).trim();
		// Its end there, here at once.
		await syncMachine(home, machine, bus);
		return line;
	};
	const records = (): JobRecord[] =>
		jobIds(home).map((id) => {
			const read = field(home, id);
			const [now, since] = [current(home, id), read("since")];
			const seconds = (Number(read("ran")) || 0) + (inRun(now) ? Math.max(0, time.now().getTime() - Date.parse(since)) / 1000 || 0 : 0);
			return { id, kind: read("kind"), project: read("project"), ...now, since, branch: read("branch"), machine: read("machine") || "local", thinking: read("thinking"), cost: read("cost"), budget: read("budget"), usage: usageOf(read("usage")), seconds, tickets: taskTickets(read("task")) };
		});
	const running = (): string[] => records().filter(inRun).map((job) => job.id);
	return {
		list: (state?: string, project?: string) => jobsText(home, time, state, project),
		// With `halt`, resolves once the stopped run is over.
		block(id: string, reason: string, halt = false): Promise<unknown> {
			blockJob(home, id, reason, bus, time.now(), halt);
			return halt ? stop(id) : Promise.resolve();
		},
		stop,
		steer(id: string, text: string): string {
			const machine = there(id);
			return machine === undefined ? steerJob(home, id, text) : ssh(machine, ["arthur", "remote-job", "steer", machine.home, id], text).trim();
		},
		// `"all"` frees every finished job, one after another; an empty list is refused, never read as everything.
		async prune(ids: readonly string[] | "all"): Promise<string[]> {
			if (ids.length === 0) throw new Error('prune needs one or more ids, or "all" for every finished job');
			// Every id is found first, so a typo refuses the prune before anything is removed.
			const all = ids === "all" ? jobIds(home) : [...new Set(ids.map((query) => findJob(home, query)))];
			const lines: string[] = [];
			for (const id of all) lines.push(`${id}: ${await prune(home, id, keep, there, checkout, cleanup)}`);
			return all.length === 0 ? ["no jobs"] : lines;
		},
		records,
		result(id: string): string {
			if (!ID.test(id)) throw new Error(`${JSON.stringify(id)}: not a job id (<date>-<kind>-<8 hex digits>)`);
			return field(home, id)("result");
		},
		log(id: string, lines: number): string[] {
			const all = field(home, findJob(home, id))("log").split("\n");
			if (all.at(-1) === "") all.pop();
			return all.slice(Math.max(0, all.length - lines));
		},
		running,
		async stopAll() {
			const ids = running();
			bus.emit("core", "stop-all", { ids });
			if (ids.length === 0) return "no running jobs";
			return (await Promise.all(ids.map((id) => stop(id).catch((error: Error) => error.message)))).join("\n");
		},
		sweep() {
			const table = processTable();
			const seen = new Set<string>();
			for (const id of jobIds(home)) {
				const read = field(home, id);
				const [pid, folder] = [read("pid"), join(home, "jobs", id)];
				// A wrapper of the job, also one that has not written its `pid` yet; the agent's command line names the record's prompt.
				const alive = wrappers(id, table).length > 0 || table.some(({ args }) => args.includes(join(folder, "prompt")));
				// A job on another machine is copied from there (job-machine.ts), not swept here.
				if (!["working", "idle"].includes(read("state")) || alive || !["", "local"].includes(read("machine"))) continue;
				seen.add(id);
				if (!gone.has(id)) continue;
				const reason = "failed: process gone";
				const moved = moveJob(home, id, bus, (now) => {
					if (!["working", "idle"].includes(now.state)) return undefined;
					appendFileSync(join(folder, "log"), `[arthur ${new Date().toISOString()}] ended: ${reason}: its wrapper ${pid || "(no pid)"} and its agent were not running on two sweeps in a row\n`);
					rmSync(join(folder, "mcp"), { recursive: true, force: true });
					return ["ended", reason];
				}, time.now());
				if (!moved) continue;
				bus.emit("core", "job-ended", { id, kind: read("kind"), project: read("project"), state: "ended", reason });
			}
			gone = seen;
		},
	};
}

// `only` keeps the jobs in that state, `project` those of that project (`/jobs` in its agent's chat).
function jobsText(home: string, time: Clock, only?: string, project?: string): string {
	const ids = jobIds(home).filter((id) => (only === undefined || field(home, id)("state") === only) && (project === undefined || field(home, id)("project") === project));
	if (ids.length === 0) return `no ${only === undefined ? "" : `${only} `}jobs${project === undefined ? "" : ` of project ${project}`}`;
	const many = new Set(ids.map((id) => field(home, id)("project"))).size > 1;
	// Each state's group, in the order of STATES; a state written by hand after them.
	const groups = new Map<string, string[]>(STATES.map((state) => [state, []]));
	for (const id of ids) {
		const read = field(home, id);
		const [state, reason] = [read("state") || "-", read("reason")];
		const ticket = taskTickets(read("task")).map((path) => FEATURE.exec(path)?.[1]).find(Boolean) ?? "-";
		const at = Date.parse(read("since"));
		const [minutes, end] = [Math.max(0, Math.floor((time.now().getTime() - at) / 60_000)), time.local(new Date(Number.isNaN(at) ? 0 : at))];
		const when = Number.isNaN(at) ? "-" : state !== "ended" ? `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}m` : end.date === time.local().date ? end.time : end.date;
		const cost = `$${Number(read("cost") || 0).toFixed(2)}/$${Number(read("budget")).toFixed(2)}`;
		const line = [ticket, read("kind"), state, when, cost, ...(many ? [read("project")] : []), id.slice(-8), ...(reason === "" ? [] : [reason])];
		groups.set(state, [...(groups.get(state) ?? []), line.join("  ")]);
	}
	return [...groups].flatMap(([group, each]) => (each.length > 0 ? [`${group}\n${each.join("\n")}`] : [])).join("\n\n");
}

// Git decides what is safe: a worker's worktree with changes, or a branch with commits HEAD does not have, stays with the record; a read-only kind's
// worktree (an empty `branch`) Git shows detached is removed with `--force`, its changes nobody's work (AR0787). On another machine `arthur remote-job prune`
// removes the worktree there, Git deciding there, the branch there when it is the one here (`tip`), and the record there; a machine that does not answer keeps
// everything. A record whose job changed where its spawn put it (`unpruned`, AR0610), against `checkout`, its project's checkout now, keeps everything,
// saying why. The `cleanup` hooks run after every check that keeps everything, right before the worktree goes, their texts first in the line.
async function prune(home: string, id: string, keep: (job: FinishedJob) => readonly unknown[], there: (id: string) => Machine | undefined, checkout: (project: string) => string, cleanup: (job: CleanupJob) => Promise<string[]>): Promise<string> {
	const read = field(home, id);
	const [root, worktree, branch] = ["root", "worktree", "branch"].map(read) as [string, string, string];
	const now = current(home, id);
	if (now.state !== "ended") return `kept: it is ${told(now)}, not ended`;
	if (read("offline") !== "") return `kept: it ended here while machine ${read("machine")} did not answer; the sweep follows its run there until its end arrives`;
	if (root === "") return "kept: its record names no repository (root)";
	// The first line of what Git said when it refused, else undefined; no hook or fsmonitor of the checkout's config runs, nor a replacement (refs/replace) is read.
	const git = (...args: string[]) => {
		const run = spawnSync("git", ["--no-replace-objects", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-C", root, ...args], { encoding: "utf8" });
		return run.status === 0 ? undefined : `git ${args[0]}: ${(run.error?.message ?? run.stderr).trim().split("\n")[0]}`;
	};
	let [done, tip, said] = [[] as string[], "", [] as string[]];
	const job = { id, kind: read("kind"), project: read("project"), task: read("task"), state: now.state, reason: now.reason, branch, worktree };
	try {
		const machine = there(id);
		const moved = unpruned(id, { project: read("project"), root, worktree, branch }, checkout(read("project")), machine !== undefined);
		if (moved !== undefined) return `kept its worktree, branch and record: ${moved}`;
		tip = branch === "" ? "" : (spawnSync("git", ["-C", root, "rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], { encoding: "utf8" }).stdout?.trim() ?? "");
		if (machine === undefined) {
			const present = existsSync(worktree);
			// `git worktree remove` runs `git status` in the worktree, which runs a clean filter the shared config or the worktree's own names (AR0400).
			const planted = present ? checkConfig(worktree).refusal : "";
			if (planted !== "") return `kept its worktree, branch and record: git worktree: ${planted}`;
			said = await cleanup({ ...job, machine: read("machine") || "local" });
			// Git's own answer, never the record's, decides the force (AR0787): a record a hand or the job's agent edited can say `branch` is empty while the
			// worktree holds a worker's branch; only a checkout `git worktree list` shows detached, which no branch's work can sit on, goes with its changes.
			const shown = present ? ((spawnSync("git", ["-C", root, "worktree", "list", "--porcelain"], { encoding: "utf8" }).stdout ?? "").split("\n\n").find((block) => block.startsWith(`worktree ${worktree}\n`)) ?? "") : "";
			const force = branch === "" && shown.split("\n").includes("detached");
			const refused = present ? git("worktree", "remove", ...(force ? ["--force"] : []), worktree) : git("worktree", "prune");
			if (refused !== undefined) return [...said, `kept its worktree, branch and record: ${refused}`].join("; ");
			done = [...said, ...(present ? [`worktree ${worktree} removed`] : [])];
		} else {
			said = await cleanup({ ...job, machine: machine.name });
			done = [...said, ssh(machine, ["arthur", "remote-job", "prune", machine.home, id, tip]).trim()].filter((line) => line !== "");
		}
	} catch (error) {
		return [...said, `kept its worktree, branch and record: ${error instanceof Error ? error.message : String(error)}`].join("; ");
	}
	if (tip !== "") {
		const kept = git("branch", "--quiet", "-d", branch);
		if (kept !== undefined) return [...done, `kept branch ${branch} and the record: ${kept}`].join("; ");
		done.push(`branch ${branch} deleted`);
	}
	const reasons = keep(job).filter((reason) => typeof reason === "string" && reason.trim() !== "");
	if (reasons.length > 0) return [...done, `kept the record: ${reasons.join("; ")}`].join("; ");
	rmSync(join(home, "jobs", id), { recursive: true, force: true });
	return [...done, "record deleted"].join("; ");
}
