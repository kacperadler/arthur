import { dirname, join } from "node:path";
import { holds } from "@arthur/core/lock";
import type { Host } from "@arthur/core/plugin";
import { mcpServers } from "./mcp.ts";
import { type Coordinator, MAX_AGENTS, QUICK, roleOptions, THINKING } from "./orchestration-options.ts";
import { ownerOf } from "./owners.ts";
import { aboveApproved, committed, FEATURE, goalKind, section } from "./plans.ts";
import { type Listed, type Session, sessionOf } from "./sessions.ts";

// What the orchestration plugin decides for every spawn and continue of every project (spec/roadmap.md, entry 26): each
// role's model (one name or an ordered list, as written: the core has the models plugin pick from it at spawn, entry 82, so
// `arthur roles` probes nothing), thinking level and the quick model from `roles`, answered to the core as `roles.model` (a
// spawn's own `--model` and `--thinking` win), and every role's model as a list, `models.lists`, which the models plugin's
// doctor lines read; and, through `beforeSpawn`, a thinking level omp does not know, a spawn while `maxAgents` jobs are in a
// run, and one while a project's own `maxAgents` of its jobs are (AR0892), are refused, before any record exists. The
// coordinator's own model and thinking are its `coordinator` options, answered for the role `coordinator`, which `arthur roles`
// shows. A job's role's MCP servers (mcp.ts) go with its answer as `mcp`, none for the coordinator's, which `supervise` hands
// its agent itself. From a project agent's session (entry 85), a spawn or continue of another project's job is refused, and
// from a role agent's a continue of another role agent's (entry 117): a check against a slip, not a boundary, since the agent
// could unset its variable. So are, from any agent's session, the refusals of a worker on no ticket (AR0913) and of one above the
// budget the owner approved for its ticket (AR0914), which his own terminal and delivery's hand-back may pass, a schedule entry not.
// A worker's level also depends on its ticket (AR0911, `workerLevels`).

// `project`'s own cap, `orchestration.project({ maxAgents })` in its file, and its jobs in a run; undefined without a cap.
export function ownSlots(host: Host, project: string): { readonly max: number; readonly running: readonly string[] } | undefined {
	const max = host.collect<readonly Listed[]>("projects").flat().find((each) => each.name === project)?.pieces?.orchestration?.maxAgents;
	if (max === undefined) return undefined;
	const running = new Set(host.jobs.running());
	return { max, running: host.jobs.list().flatMap((job) => (job.project === project && running.has(job.id) ? [job.id] : [])) };
}

// The refusal at a cap, `of` naming whose it is; undefined while a slot is free.
const full = (of: string, max: number, running: readonly string[]) =>
	running.length < max ? undefined : `maxAgents${of} is ${max} and ${running.length} job${running.length === 1 ? "" : "s"}${of} ${running.length === 1 ? "is" : "are"} in a run: ${running.join(", ")}; spawn again once one ends`;

// The highest of `levels`, omp's order; `auto`, omp's own choice, ranks lowest, so it never stands in for high.
const highest = (levels: readonly (string | undefined)[]) => {
	const rank = (level: string) => ["auto", ...THINKING].indexOf(level);
	return levels.filter((level) => level !== undefined).toSorted((a, b) => rank(b) - rank(a))[0];
};

// What a spawn names when it asks for its role's model: the job's project and the `Ticket:` files its task names.
type Asked = { readonly project: string; readonly tickets: readonly string[] };
// A worker's level on the tickets its task names, each as HEAD holds it: `thinkingByKind` by the ticket's kind, else `thinking`; at least
// high for `security`, `- Plan: yes` and `- Effort: high`; the highest of several tickets. Without a ticket, `thinking`. And the levels by kind.
function workerLevels(host: Host, { project, tickets }: Asked = { project: "", tickets: [] }): { readonly thinking?: string; readonly thinkingByKind: Readonly<Record<string, string>> } {
	const { thinking, thinkingByKind: given = {} } = roleOptions(host.options, "worker");
	const kinds = new Map(Object.entries({ ...given, security: given.security ?? highest([thinking, "high"]) }).flatMap(([kind, level]) => (level === undefined ? [] : [[kind, level] as const])));
	// Only once a task names a ticket: the board needs the project list.
	const where = tickets.length === 0 ? undefined : host.board.projects().find((each) => each.name === project);
	const levels = where === undefined ? [] : committed(where.path, tickets).map(({ text }) => {
		const own = kinds.get(goalKind(text) ?? "") ?? thinking;
		return section(text, "Goal").some((line) => ["- Plan: yes", "- Effort: high"].includes(line.trimEnd())) ? highest([own, "high"]) : own;
	});
	return { thinking: highest(levels) ?? thinking, thinkingByKind: Object.fromEntries(kinds) };
}

export function spawnRules(host: Host, coordinator: Coordinator, sessions: readonly Session[]): void {
	const max = (host.options.maxAgents as number | undefined) ?? MAX_AGENTS;
	const quick = roleOptions(host.options, QUICK).model as string | undefined;
	host.provide("roles.model", (role: string, asked?: Asked) => {
		const { model, thinking } = role === QUICK ? {} : role === "coordinator" ? coordinator : roleOptions(host.options, role);
		const mcp = role === QUICK || role === "coordinator" ? undefined : mcpServers(host.options, host.env, role);
		return { model, thinking, quick, ...(role === "worker" && workerLevels(host, asked)), ...(mcp && { mcp }) };
	});
	host.provide("models.lists", () =>
		Object.keys(host.options.roles ?? {}).flatMap((role) => {
			const { model } = role === QUICK ? {} : roleOptions(host.options, role);
			return model === undefined ? [] : [[model].flat()];
		}),
	);
	host.jobs.beforeSpawn(({ kind, thinking, project, tickets, budgetUsd, free, id }) => {
		if (thinking !== undefined && !THINKING.includes(thinking)) return `thinking level ${JSON.stringify(thinking)} is not one of ${THINKING.join(", ")}`;
		const session = sessionOf(sessions);
		const own = session?.project;
		if (own !== undefined && project !== own) return `the agent of project ${own} ${id === undefined ? "spawns" : "continues"} only ${own}'s jobs, not ${project}'s; the coordinator directs ${project}`;
		if (session?.agent !== undefined) {
			const owner = ownerOf(host, sessions, id, project);
			if (owner.agent !== undefined && owner.name !== session.name)
				return `${id} is role agent ${owner.project}/${owner.agent}'s job, which it continues, or the lead of ${owner.project}; hand the work to the lead: arthur agent tell ${owner.project} '<what the job needs>'`;
		}
		if (kind === "worker") {
			// The variable alone marks the session of an agent no project file names any more, which runs on until `arthur run` starts again.
			const agent = session !== undefined || Boolean(process.env.ARTHUR_ORCHESTRATION_FOLDER);
			// Only a path in a ticket's folder gets the core's check that the ticket is approved (board-jobs.ts).
			if (agent && id === undefined && !tickets.some((path) => FEATURE.test(path)))
				return `an agent starts a worker only on an approved ticket, named on a line Ticket: spec/features/<id>-<slug>/ticket.md; its task names ${tickets.join(", ") || "none"}: make one with arthur ticket new '<title>', get it approved, then spawn on it`;
			// A worker `arthur run` starts is a schedule entry's, which an agent may have added; one it continues is the hand-back's.
			const held = !free && (agent || (id === undefined && holds(join(dirname(host.folder), "run.pid"))));
			const where = held ? host.board.projects().find((each) => each.name === project) : undefined;
			const above = where && aboveApproved(where, tickets, budgetUsd);
			if (above !== undefined) return above;
		}
		const slots = ownSlots(host, project);
		return full("", max, host.jobs.running()) ?? (slots && full(` of project ${project}`, slots.max, slots.running));
	});
}
