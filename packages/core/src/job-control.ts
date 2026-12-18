import { appendFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { Bus } from "./events.ts";
import type { Job } from "./jobs.ts";
import { checkLimits, reached } from "./job-limits.ts";
import { type Machine, sshAsync } from "./job-machine.ts";
import { capFields, recordedJob, writeMcp } from "./job-record.ts";
import { type Caps, launch, type Slice } from "./job-scope.ts";
import { misplaced } from "./job-sandbox.ts";
import { GRACE_SECONDS } from "./job-stop.ts";
import { type Current, current, field, ID, inRun, moveJob, told, write } from "./job-state.ts";
import { takeLock } from "./lock.ts";
import { launched, syncMachine } from "./machine-sync.ts";
import { processTable } from "./process-table.ts";
import type { McpServers } from "./roles.ts";
import { queueSteer } from "./steer-inbox.ts";

// Stop, steer and continue a job from its record `<home>/jobs/<id>/`: docs/commands/stop.md, steer.md and continue.md.

// How long `arthur stop` waits for the wrapper to write the end: the grace, the SIGKILL, the scope.
const STOP_WAIT_SECONDS = GRACE_SECONDS + 10;

// The job's record folder and a reader of its files; refused for an id that names no job.
function record(home: string, id: string): { readonly folder: string; readonly field: (name: string) => string } {
	const folder = join(home, "jobs", id);
	if (!ID.test(id) || !existsSync(join(folder, "kind"))) throw new Error(`${id}: no such job in ${join(home, "jobs")}`);
	return { folder, field: field(home, id) };
}

// The pids of job `id`'s wrappers, told by their command line `.../wrapper.ts <home> <id> <agent> <project> <root> <worktree>` (`launch`, job-scope.ts),
// also before one wrote its `pid` (a continue killed meanwhile left that moment) and not a process that took its pid since.
export function wrappers(id: string, table = processTable()): string[] {
	return table.filter(({ args }) => args.includes(` ${id} `, args.indexOf("/wrapper.ts ") + 1) && args.includes("/wrapper.ts ")).map((entry) => String(entry.pid));
}

// Returns the line `arthur stop` prints once the job's run is over. A job blocked on the user, not in a run, ends at once.
export async function stopJob(home: string, id: string, bus: Bus): Promise<string> {
	const { folder, field } = record(home, id);
	const now = current(home, id);
	if (onUser(now)) return endOnUser(home, id, folder, bus);
	if (!inRun(now)) throw new Error(`${id} is ${told(now)}, not in a run; nothing to stop`);
	const pid = field("pid");
	if (!wrappers(id).includes(pid)) throw new Error(`${id}: its wrapper ${pid} is gone though its state says ${now.state}; nothing to stop`);
	process.kill(Number(pid), "SIGTERM");
	for (const end = Date.now() + STOP_WAIT_SECONDS * 1000; inRun(current(home, id)); await sleep(50))
		if (Date.now() > end) throw new Error(`${id}: its wrapper ${pid} did not end the job within ${STOP_WAIT_SECONDS} seconds of SIGTERM`);
	const final = current(home, id);
	return final.reason === "stopped" ? `${id}: stopped` : `${id}: ${told(final)} before the stop`;
}

// A run that ended blocked on the user (`Blocked: user`, or a plugin's block that stopped it), whose question may never be answered.
export const onUser = (now: Current): boolean => now.state === "blocked" && now.reason.startsWith("user: ") && !inRun(now);

// Ends job `id` blocked on the user as a stop would, `state` last, then `job-ended`. Its `continuing` lock keeps a continue
// from resuming it meanwhile; one that moved it on before the lock was taken leaves it to `stopJob` again.
function endOnUser(home: string, id: string, folder: string, bus: Bus): Promise<string> | string {
	const lock = takeLock(join(folder, "continuing"));
	if ("heldBy" in lock) throw new Error(`${id}: being continued`);
	let moved: boolean;
	try {
		moved = moveJob(home, id, bus, (now) => {
			if (!onUser(now)) return undefined;
			appendFileSync(join(folder, "log"), `[arthur ${new Date().toISOString()}] arthur stop: ended while ${told(now)}\n`);
			return ["ended", "stopped"];
		});
	} finally {
		lock.release();
	}
	if (!moved) return stopJob(home, id, bus);
	const read = field(home, id);
	bus.emit("core", "job-ended", { id, kind: read("kind"), project: read("project"), state: "ended", reason: "stopped" });
	return `${id}: stopped`;
}

// Returns the steer's number.
export function steerJob(home: string, id: string, text: string): string {
	const { folder, field } = record(home, id);
	if (text.trim() === "") throw new Error("the text is empty");
	const now = current(home, id);
	if (!inRun(now)) throw new Error(`${id} is ${told(now)}, not in a run; a steer reaches only a job in a run, and arthur continue resumes an ended or blocked worker`);
	try {
		return queueSteer(join(folder, "steer"), field("pid"), text.trim());
	} catch (error) {
		throw new Error(`${id}: ${error instanceof Error ? error.message : String(error)}; arthur continue ${id} with it`);
	}
}

// `arthur continue` (docs/commands/continue.md): returns why the wrapper did not start, or undefined. Its lock `continuing` is
// taken before the state is read and released here only when the continue fails; else the new wrapper removes it. A job on
// another machine (`there`) is checked here, then continued there by `arthur remote-job continue`, which refuses it as here.
// `check` runs the `beforeSpawn` checks, holding the spawn lock (spawn-check.ts) until the job is `working` again, and answers the caps in force now
// (`jobs.limits`), which replace the record's at the launch, and the role's MCP servers (`writeMcp`); its `spend` runs before anything starts or is written;
// `prepare` runs the prepares told it is a continue, their variables going to the wrapper here, else on the stdin of `remote-job
// continue` as at a spawn, never into the record; `uncapped` hears why a job with caps runs bare here (job-scope.ts). The record's `continue`, what omp gets, has a word joiner before each `@` omp would read a file for, as `task` (job-record.ts).
// `root` names a project's checkout now, against which the record's place is checked, as its job writes it (`misplaced`, AR0597).
export async function continueJob(home: string, id: string, instruction: string, budgetUsd: number | undefined, agent: string, slice: Slice, bus: Bus, uncapped: (why: string) => void, steps: { readonly check: (job: Job) => Promise<{ readonly release: () => void; readonly spend: () => Promise<void>; readonly caps: Caps; readonly mcp?: McpServers }>; readonly prepare: (job: Job) => Promise<Readonly<Record<string, string>>>; readonly root: (name: string) => string; readonly config?: Parameters<typeof launch>[7] }, there?: Machine): Promise<string | undefined> {
	const { folder, field } = record(home, id);
	if (instruction.trim() === "") throw new Error("the instruction is empty");
	const lock = takeLock(join(folder, "continuing"));
	if ("heldBy" in lock) throw new Error(`${id}: being continued`);
	let [failed, release] = ["refused" as string | undefined, () => {}];
	try {
		const recorded = recordedJob(id, field);
		const { kind, project, branch, worktree, tickets, machine } = recorded;
		const now = current(home, id);
		if (inRun(now)) throw new Error(`${id} is ${told(now)}, in a run; a job in a run is not continued, arthur steer gives it a correction`);
		if (branch === undefined) throw new Error(`${id} is a ${kind}, a read-only kind without a branch of its own; only a job with a branch is continued`);
		if (worktree === "" || (there === undefined && !existsSync(worktree))) throw new Error(`${id}: its worktree was pruned; spawn a new job on its branch ${branch}`);
		const moved = there === undefined ? misplaced(id, recorded, steps.root(project)) : undefined;
		if (moved !== undefined) throw new Error(`${id}: ${moved}; its record was changed since the spawn: spawn a new job on its branch ${branch}`);
		checkLimits("continue", { budgetUsd });
		const asked = { ...recorded, budgetUsd: budgetUsd ?? recorded.budgetUsd };
		// The wrapper stops a run at the first message whose cost has reached the budget, so this one would spend and end at once (AR0739).
		const cost = Number(field("cost"));
		if (reached(cost, asked.budgetUsd)) throw new Error(`${id}: its cost $${cost.toFixed(4)} reached the budget of $${asked.budgetUsd}, so its run would stop at once: --budget is the budget of all its runs together, not an amount on top; give one above $${cost}`);
		const passed = await steps.check(asked);
		release = passed.release;
		const job = { ...asked, cpu: passed.caps.cpu, memory: passed.caps.memory, feature: passed.caps.feature };
		const env = await steps.prepare(job);
		const budget = budgetUsd === undefined ? [] : [String(budgetUsd)];
		// Two wrappers never run for a job: one running past the grace refuses the continue. Its `pid` goes, so `launch` waits for the new one's.
		for (const end = Date.now() + GRACE_SECONDS * 1000; there === undefined; await sleep(50)) {
			const running = wrappers(id);
			if (running.length === 0) break;
			if (Date.now() > end) throw new Error(`${id}: its wrapper ${running.join(", ")} still runs ${GRACE_SECONDS} seconds on; a second one is not started beside it`);
		}
		await passed.spend();
		const startedThere = there && launched(home, there, await sshAsync(there, ["arthur", "remote-job", "continue", there.home, id, agent, slice.slice, JSON.stringify(passed.caps), ...budget], JSON.stringify({ instruction: instruction.trim(), env })), bus);
		if (budgetUsd !== undefined) write(folder, "budget", String(budgetUsd));
		for (const [name, text] of Object.entries(capFields(passed.caps))) write(folder, name, text);
		if (there === undefined) {
			rmSync(join(folder, "pid"), { force: true });
			write(folder, "continue", instruction.trim().replace(/(?<=^|[\s([{<"'`])@/g, "\u2060@"));
			writeMcp(folder, passed.mcp);
			appendFileSync(join(folder, "log"), `[arthur ${new Date().toISOString()}] arthur continue: ${instruction.trim().split("\n")[0]}\n`);
		}
		moveJob(home, id, bus, () => ["working", ""]);
		release();
		bus.emit("core", "job-started", { id, kind, project, root: job.root, branch, worktree, tickets, machine });
		failed = there === undefined ? await launch(home, job, agent, slice, bus, uncapped, env, steps.config) : startedThere;
		// The wrapper there did not start: its end, here at once.
		if (there !== undefined && failed !== undefined) await syncMachine(home, there, bus);
		return failed;
	} finally {
		release();
		// A wrapper there removes the lock there, not this one.
		if (failed !== undefined || there !== undefined) lock.release();
	}
}
