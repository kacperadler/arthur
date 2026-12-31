import { rmSync } from "node:fs";
import { join } from "node:path";
import { taskTickets } from "./board-jobs.ts";
import type { Clock } from "./clock.ts";
import type { Bus } from "./events.ts";
import { addWorktree, branchExists, fileAt, head, removeWorktree } from "./git.ts";
import { checkout, checkouts } from "./job-checkout.ts";
import { type Limits, spawnLimits } from "./job-limits.ts";
import { continueJob } from "./job-control.ts";
import { addThere, LOCAL, type Machine, machineRegistry, reach, removeThere, type Requires } from "./job-machine.ts";
import { type Kind, kindRegistry } from "./job-kinds.ts";
import { type Cleanup, jobCleanup } from "./job-cleanup.ts";
import { extensionPath, newJob, writeRecord } from "./job-record.ts";
import { jobUpkeep } from "./job-records.ts";
import type { Jobs } from "./host-jobs.ts";
import { launchThere, syncMachines } from "./machine-sync.ts";
import { pluginStep } from "./plugin-host.ts";
import { spawnChecks } from "./spawn-check.ts";
import { type Collect, describeRoles, EVERY_JOB, prompt, type Role, roleModel, roleReads, roleRegistry, type RoleView } from "./roles.ts";
import { type Caps, jobCaps, jobEnv, launch, type Slice, sayUncapped } from "./job-scope.ts";
import { pickModel } from "./job-model.ts";
import type { Board } from "./board.ts";
import { fileJob } from "./ticket-file.ts";

// The job runner's spawn and the job record (spec/roadmap.md, entries 9 and 11). A worker gets its own branch and worktree from HEAD, a read-only kind a detached checkout of HEAD; both live in `.arthur-worktrees/<id>` beside the repository, outside the main checkout and the home folder. The record is `<home>/jobs/<id>/`, one file per key, appearing whole; then the wrapper starts.

// `kind` defaults to `worker`, `project` to the main one; left undefined, `model` and `thinking` are the role's (a worker's `thinking` by its ticket too, AR0911), a limit the kind's; `decision`: the owner's decision id `arthur spawn --budget 0 --decision <id>` names, "" for none, which orchestration's check holds a paid job with no limit to (AR0355).
export type SpawnRequest = {
	readonly task: string;
	readonly kind?: string;
	readonly project?: string;
	readonly model?: string | readonly string[];
	readonly thinking?: string;
	readonly timeoutMinutes?: number;
	readonly budgetUsd?: number;
	// A registered machine; left out, the one a plugin's `jobs.place` answers, else `local`. `requires`: the labels it needs there.
	readonly machine?: string;
	readonly requires?: Requires;
	readonly ignoreRestart?: boolean;
	readonly decision?: string;
	// A commit of the repository besides HEAD that the job needs on its machine (a review's branch tip): pushed there with the base.
	readonly fetch?: string;
};

// A spawn as `beforeSpawn` checks it: `tickets` holds every `Ticket:` file the task names, as written; `quick` is omp's `--smol`; `ignoreRestart` its `--ignore-restart` (session's restart guard); `modelWhy` why its model was picked (job-model.ts), `free` whether it costs nothing, its budget then 0; `decision` the request's, on a paid model only; `id` a continue's job. A check's reason refuses it; undefined lets it go on, as does a returned function, its spend (a budget decision), run once nothing here may refuse: a spawn's prepares ran, a continue's not yet started (AR0811).
export type Spawn = {
	readonly task: string;
	readonly kind: string;
	readonly project: string;
	readonly model: string | undefined;
	readonly modelWhy?: string;
	readonly thinking: string | undefined;
	readonly quick: string | undefined;
	readonly timeoutMinutes: number;
	readonly budgetUsd: number;
	readonly free: boolean;
	readonly tickets: readonly string[];
	readonly machine: string;
	readonly ignoreRestart: boolean;
	readonly decision?: string;
	readonly id?: string;
};

// A job as `prepare` gets it; `base` is the commit it starts from, `branch` undefined for a read-only kind; its caps are what a plugin's `jobs.limits` answers.
export type Job = Spawn & Caps & { readonly id: string; readonly root: string; readonly base: string; readonly branch: string | undefined; readonly worktree: string };
// A job as `spawn` returns it: `warnings` are the prompt's; `failed` why its wrapper did not start, the job ended `failed`.
export type Started = Job & { readonly warnings: readonly string[]; readonly failed: string | undefined };

export type SpawnCheck = (spawn: Spawn) => string | undefined | (() => void) | Promise<string | undefined | (() => void)>;
export type Prepare = (job: Job, env: Readonly<Record<string, string>>, continued: boolean) => void | Readonly<Record<string, string>> | Promise<void | Readonly<Record<string, string>>>;

// The runner of one load; `owner` is the plugin that registers, named in refusals. `prune` keeps a record a plugin's `jobs.keep` asks for,
// after its `jobs.cleanup` hooks ran, each within `limitMs` (job-cleanup.ts); `sweep`: dead jobs here, then the copy from every other machine.
export type JobRunner = Omit<ReturnType<typeof jobUpkeep>, "sweep"> & { sweep(): Promise<void> } & Pick<Jobs, "spawn" | "run" | "machines" | "home" | "slice" | "defaultBudgetUsd" | "prompt" | "vision" | "criteria" | "registerExtension"> & {
	cleanup(owner: string, fn: Cleanup, limitMs?: number): void;
	registerKind(owner: string, kind: Kind): void;
	registerRole(owner: string, role: Role): void;
	beforeSpawn(owner: string, check: SpawnCheck): void;
	prepare(owner: string, fn: Prepare): void;
	registerMachine(owner: string, machine: Machine): void;
	continue(id: string, instruction: string, budgetUsd?: number, ignoreRestart?: boolean, decision?: string): Promise<string | undefined>;
	file(board: Board, id: string | undefined, job: string): string;
	// What `arthur roles` prints: each role, the files it reads in the project's main checkout, and its model.
	roles(project?: string): Promise<RoleView[]>;
};

// `folder` is the config's, with its `envFile`, and in the repository jobs start from while no plugin provides `projects` (job-checkout.ts); `limits` are the core's `jobs` options and the jobs' slice, `agent` its `agent.command`; `collect` reads what the plugins provide, e.g. a prompt's sections and the project list; the bus's `hide` names each env value in the prompt (secret-names.ts).
export function jobRunner(home: string, folder: string, envFile: string, limits: Limits & Slice & { readonly idleMinutes: number; readonly offlineGraceMinutes: number; readonly unsandboxed: boolean }, agent: string, time: Clock, bus: Bus, collect: Collect): JobRunner {
	const [kinds, roles, machines] = [kindRegistry(), roleRegistry(), machineRegistry(home)];
	const where = (project: string | undefined) => checkout(folder, collect("projects", []), project);
	const [checks, prepares, extensions, hooks] = [spawnChecks(home), [] as { readonly owner: string; readonly fn: Prepare }[], [] as string[], jobCleanup(bus)];
	const upkeep = jobUpkeep(home, time, bus, (job) => collect("jobs.keep", [job]), machines.of, (project) => where(project).root, hooks.run);
	const prepared = async (job: Job, continued: boolean) => {
		const env: Record<string, string> = {};
		for (const { owner, fn } of prepares) Object.assign(env, jobEnv(owner, await pluginStep(owner, "prepare", () => fn(job, { ...env }, continued))));
		return env;
	};
	const runner: JobRunner = {
		...upkeep,
		...roleReads(roles, where),
		sweep: async () => (upkeep.sweep(), await syncMachines(home, machines.others(), bus, time.now(), limits.offlineGraceMinutes)),
		registerKind: (owner, kind) => kinds.register(owner, kind),
		registerRole: (owner, role) => roles.register(owner, role),
		registerExtension: (url) => void extensions.push(extensionPath(url)),
		beforeSpawn: (owner, check) => checks.add(owner, check),
		prepare: (owner, fn) => void prepares.push({ owner, fn }),
		cleanup: hooks.add,
		registerMachine: (owner, machine) => machines.register(owner, machine),
		run: (machine, argv, limitSeconds, input) => machines.run(machine, argv, limitSeconds, input),
		machines: () => [LOCAL, ...machines.others().map((machine) => machine.name)],
		home: (name) => machines.home(name),
		slice: limits.slice,
		defaultBudgetUsd: limits.budgetUsd,
		roles: (project) => describeRoles(roles, kinds.all(), where(project), collect),
		continue: (id, instruction, budgetUsd, ignoreRestart = false, decision) =>
			continueJob(home, id, instruction, budgetUsd, agent, limits, bus, (why) => sayUncapped(home, LOCAL, why, bus), { check: async (job) => ({ mcp: kinds.get(job.kind) && (await roleModel(collect, kinds.get(job.kind)!.role)).mcp, caps: await jobCaps(collect("jobs.limits", [{ ...job, ignoreRestart }])), ...(await checks.pass({ ...job, ignoreRestart, ...(job.free || decision === undefined ? {} : { decision }) })) }), prepare: (job) => prepared({ ...job, ignoreRestart }, true), root: (project) => where(project).root, config: { folder, envFile } }, machines.of(id)),
		file: (board, id, job) => fileJob(home, board, (name) => kinds.get(name)?.file, id, job),
		async spawn(request) {
			const name = request.kind ?? "worker";
			const kind = kinds.get(name);
			if (kind === undefined) throw new Error(`unknown kind ${name}; kinds: ${kinds.all().map((each) => each.name).sort().join(", ")}`);
			const role = roles.get(kind.role);
			if (request.task.trim() === "") throw new Error("the task is empty");
			const { root, project, files } = where(request.project);
			const commit = head(root);
			if (commit === undefined) throw new Error(`${root} has no commit yet; a job starts from HEAD`);
			const fetch = request.fetch === undefined ? undefined : /^[0-9a-f]{7,40}$/.test(request.fetch) ? head(root, request.fetch) : undefined;
			if (request.fetch !== undefined && fetch === undefined) throw new Error(`fetch: ${JSON.stringify(request.fetch)} is no commit of ${root}; give its hex id`);
			if (!kind.readOnly && branchExists(root, "arthur")) throw new Error(`${root} has a branch named arthur, so Git cannot create a worker's branch arthur/<id> beside it; rename it: git branch -m arthur <new-name>`);
			const tickets = taskTickets(request.task);
			const missing = tickets.filter((path) => !fileAt(root, commit, path));
			if (missing.length > 0) throw new Error(`Ticket: ${missing.join(", ")}: no such file at HEAD (${commit.slice(0, 7)}); commit it first`);
			const preset = await roleModel(collect, role.name, { project, tickets });
			const { task, model: wanted = preset.model, thinking = preset.thinking } = request;
			const { timeoutMinutes, budgetUsd } = spawnLimits(request, kind, limits);
			const asked = { task, kind: name, project, thinking, quick: preset.quick, timeoutMinutes, budgetUsd, tickets };
			const machine = await machines.pick(request.machine, request.requires, () => collect("jobs.place", [{ ...asked, model: wanted, machine: request.machine, requires: request.requires }]));
			const picked = await pickModel(collect, wanted, machine.name);
			const spawn: Spawn = { ...asked, ...picked, budgetUsd: picked.free ? 0 : budgetUsd, machine: machine.name, ignoreRestart: request.ignoreRestart === true, ...(picked.free || request.decision === undefined ? {} : { decision: request.decision }) };
			const caps = await jobCaps(collect("jobs.limits", [spawn]));
			const { release, spend } = await checks.pass(spawn);
			try {
				// The project's repository on another machine, where every step after this one runs over SSH; undefined on `local`.
				const there = machine.name === LOCAL ? undefined : await reach(machine, project, root, commit, fetch);
				const job = newJob(home, time.local().date, { ...spawn, ...caps }, root, commit, kind.readOnly, there ?? root);
				if (there === undefined) addWorktree(root, job.worktree, commit, job.branch);
				let [warnings, added, env] = [[] as string[], false, {} as Readonly<Record<string, string>>];
				try {
					// A worktree on another machine: the project's files the prompt reads come from the main checkout.
					const built = prompt(role, there === undefined ? job.worktree : root, files, () => [EVERY_JOB, ...collect("prompt", [role.name, job])]), named = bus.hide(built.prompt);
					warnings = [...built.warnings, ...(there !== undefined && preset.mcp ? [`MCP servers left out on ${machine.name}, which Arthur sends no MCP secret (arthur spawn --help, "On another machine"): ${Object.keys(preset.mcp).join(", ")}`] : [])];
					const [own, since] = [{ resumeOnBudget: kind.resumeOnBudget === true, verdicts: kind.verdicts ?? [], extensions }, time.now()];
					if (there !== undefined) await addThere(machine, { job: { ...job, root: there }, prompt: named, kind: own, idleMinutes: limits.idleMinutes, unsandboxed: limits.unsandboxed, since: since.toISOString() });
					added = true;
					writeRecord(home, job, named, own, limits.idleMinutes, limits.unsandboxed, since, checkouts(collect("projects", [])), there === undefined ? preset.mcp : undefined);
					release();
					env = await prepared(job, false);
					await spend();
				} catch (error) {
					if (there === undefined) removeWorktree(root, job.worktree, job.branch);
					else if (added) await removeThere(machine, job.id);
					rmSync(join(home, "jobs", job.id), { recursive: true, force: true });
					throw new Error(`${error instanceof Error ? error.message : String(error)}; the job's worktree and record were removed`);
				}
				bus.emit("core", "job-started", { id: job.id, kind: name, project, root, branch: job.branch, worktree: job.worktree, tickets, machine: machine.name });
				const failed = there === undefined ? await launch(home, job, agent, limits, bus, (why) => sayUncapped(home, LOCAL, why, bus), env, { folder, envFile }) : await launchThere(home, machine, job.id, agent, limits.slice, bus, env);
				return { ...job, warnings, failed };
			} finally {
				release();
			}
		},
	};
	runner.registerKind("core", { name: "worker", readOnly: false, role: "worker" });
	runner.registerRole("core", { name: "worker", file: new URL("../roles/worker.md", import.meta.url), criteria: ["styleguide", "verify"] });
	return runner;
}
