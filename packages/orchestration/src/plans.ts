import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { normalize } from "node:path";
import type { Host, Project } from "@arthur/core/plugin";
import { type Answer, decisionLine, decisions, type Entry, readLog } from "./decision-log.ts";
import { filePlan, filePlanReview } from "./plan-file.ts";

// Planning of large tickets (spec/roadmap.md, entry 28): the kinds `plan` and `plan-review` with their roles and filing, the
// refusals before a spawn, and the procedure the wake carries when one ends: docs/commands/plan.md.

export const PLAN = "plan";
const PLAN_REVIEW = "plan-review";
// A plan's budget when `plan.budgetUsd` is left out: plans of the harness Arthur replaces stopped at $2 twice.
export const PLAN_BUDGET = 5;
// The ticket a task's `Ticket:` path lies in, and its folder: `spec/features/<id>-<slug>/...`; owners.ts matches jobs by it too.
export const FEATURE = /(?:^|\/)(spec\/features\/([A-Z]+\d{4,})-[^/]+)\//;
const TICKET = /^spec\/features\/[A-Z]+\d{4,}-[^/]+\/ticket\.md$/;
// Under a ticket's Goal: it gets a plan the owner approves before a worker; any spelling, case or language but `- Plan: yes` is refused.
const MARK = /^\s*(?:[-*+–]|\d+[.)])\s*\**plan\**\s*:/i;
// Under it too: a worker at high whatever the kind (spawn-rules.ts). Any other bullet whose first word is Effort is refused, in any case or emphasis, and
// any other line that opens with Effort and a `:`, a `=` or high, but no quote (`>`), so no such spelling runs the ticket at a lower level (AR0911).
const EFFORT = /^(?:\s*(?:[\p{Pd}+•]|\*\s|\d+[.)])(?:\[x\]|[^\p{L}>])*effort(?!\p{L})|[^\p{L}>]*effort[\W_]*(?:[:=]|high\b))/iu;
// Under its Decisions: the owner's approval of the plan.md that commit holds, with the decision id `arthur decision answer` wrote
// at its end (a cut line's too); and that answer's decision as the log holds it.
const APPROVED = /^- \d{4}-\d\d-\d\d: Plan approved by the owner: plan\.md at ([0-9a-f]{7,40})\b(?:.*\(([A-Z]+-D\d+)\b[^()]*\)\s*$)?/;
const DECIDED = /^Plan approved by the owner: plan\.md at ([0-9a-f]{7,40})\b/;
// Under its Decisions: autopilot's record (autopilot.ts) with the budget it checked.
const PRE_APPROVED = /^- \d{4}-\d\d-\d\d: Pre-approved by policy: .*, budget \$(\d+(?:\.\d+)?) of the \$\S+ cap\s*$/;
// In a budget question's option 1: the new total, its first dollar amount but one after `from`; or, with none, no limit.
const TOTAL = /(?<!\bfrom )\$(\d+(?:\.\d+)?)/i;
const NO_LIMIT = /\bno (?:budget )?limit\b|--budget 0(?![\d.])/i;

export function plans(host: Host): void {
	const budgetUsd = (host.options.plan as { readonly budgetUsd?: number } | undefined)?.budgetUsd ?? PLAN_BUDGET;
	host.jobs.registerRole({ name: "planner", file: new URL("../roles/planner.md", import.meta.url), criteria: ["styleguide"] });
	host.jobs.registerRole({ name: "plan-reviewer", file: new URL("../roles/plan-reviewer.md", import.meta.url), criteria: ["styleguide"] });
	host.jobs.registerKind({ name: PLAN, readOnly: true, role: "planner", budgetUsd, resumeOnBudget: true, file: filePlan });
	host.jobs.registerKind({ name: PLAN_REVIEW, readOnly: true, role: "plan-reviewer", verdicts: ["PASS", "FAIL"], file: filePlanReview });
	// These checks' refusals, which no wait lifts, unlike `maxAgents`': delivery's hand-back asks, in the process that refused, whether one it got is among them (AR0883).
	const lasting = new Set<string>();
	host.provide("refusal.lasting", (reason: string) => lasting.has(reason));
	host.jobs.beforeSpawn(({ kind, project, task, tickets, budgetUsd, free }) => {
		const plan = kind === PLAN || kind === PLAN_REVIEW;
		if (!plan && (kind !== "worker" || tickets.length === 0)) return undefined;
		// Only once a task names a ticket: the board needs the project list.
		const where = host.board.projects().find((each) => each.name === project);
		const reason = plan ? planTicket(host, kind, () => where?.path ?? "", tickets) : unapproved(where, task, tickets, budgetUsd, free);
		if (reason !== undefined) lasting.add(reason);
		return reason;
	});
	const procedure = new URL("../roles/coordinator/plan-ended.md", import.meta.url);
	host.provide("coordinator.wake", (job: { readonly kind?: unknown }) => (job.kind === PLAN || job.kind === PLAN_REVIEW ? readFileSync(procedure, "utf8").trim() : undefined));
	// Asked by delivery's hand-back with its worker's project and tickets (AR0881): what `overBudget` lets the worker have in all, undefined when the policy holds none.
	host.provide("ticket.preApproved", ({ project, tickets }: { readonly project?: string; readonly tickets: readonly string[] }) => {
		const where = host.board.projects().find((each) => each.name === project);
		const held = where === undefined ? [] : committed(where.path, tickets).flatMap(({ id, text }) => heldBudget(where, id, section(text, "Decisions")) ?? []);
		return held.length > 0 ? Math.min(...held) : undefined;
	});
}

// A plan or a plan review names its one ticket as `Ticket: spec/features/<id>-<slug>/ticket.md`, so placement reads the ticket's
// labels; a plan review needs the ticket's committed plan.md.
function planTicket(host: Host, kind: string, at: () => string, tickets: readonly string[]): string | undefined {
	const [path = ""] = tickets;
	if (tickets.length !== 1 || !TICKET.test(path))
		return `a ${kind} job names its one ticket on a line Ticket: spec/features/<id>-<slug>/ticket.md; its task names ${tickets.length === 0 ? "none" : tickets.join(", ")}`;
	const [, folder = "", id = ""] = FEATURE.exec(path) ?? [];
	if (host.board.get(id) === undefined) return `${id} is not on the board`;
	if (kind === PLAN_REVIEW && blob(at(), "HEAD", `${folder}/plan.md`) === undefined)
		return `${id} has no committed plan.md to review; file its plan first (arthur ticket file ${id} <plan job>) and commit it`;
	return undefined;
}

// A worker, or a continue, on a ticket with a Plan line under its Goal needs the plan the owner approved: committed at HEAD as at the
// commit a Decisions line names, and on the task's `Plan:` line; one pre-approved by policy, a budget within the one held (overBudget).
function unapproved(where: Project | undefined, task: string, tickets: readonly string[], budgetUsd: number, free: boolean): string | undefined {
	const planned = new Set(Array.from(task.matchAll(/\bPlan:\s*`?([^\s`]+)/g), (match) => (match[1] ?? "").replace(/[.,;:!?)]+$/, "")));
	const refused = committed(where?.path ?? "", tickets).flatMap(({ folder, id, text }) => {
		const effort = section(text, "Goal").find((line) => EFFORT.test(line) && line.trimEnd() !== "- Effort: high");
		if (effort !== undefined) return [`${id}: its Goal line "${effort.trim()}" is not "- Effort: high", the one accepted form`];
		const decisions = section(text, "Decisions"), marks = section(text, "Goal").filter((line) => MARK.test(line));
		return [marks.length > 0 && where !== undefined ? unplanned(where, folder, id, decisions, planned, marks) : undefined, overBudget(where, id, decisions, budgetUsd, free)].flatMap((reason) => reason ?? []);
	});
	return refused.length > 0 ? refused.join("; ") : undefined;
}

// Each path as written, by which the core counts the job, and with its `..` followed (AR0930), as Git does for one that starts with `./`.
const paths = (tickets: readonly string[]): string[] => tickets.flatMap((path) => [path, normalize(path)]);

// Each ticket `tickets` names, once, with the ticket.md HEAD of the checkout `at` holds; none without one there.
export function committed(at: string, tickets: readonly string[]): { readonly folder: string; readonly id: string; readonly text: string }[] {
	const folders = new Map(paths(tickets).map((path) => FEATURE.exec(path)?.slice(1, 3) ?? []).flatMap(([folder, id]) => (folder === undefined || id === undefined ? [] : [[folder, id] as const])));
	return [...folders].flatMap(([folder, id]) => {
		const shown = spawnSync("git", ["--no-replace-objects", "-C", at, "cat-file", "blob", `HEAD:${folder}/ticket.md`], { encoding: "utf8" });
		return shown.status === 0 ? [{ folder, id, text: shown.stdout }] : [];
	});
}

// Why a worker may not start yet on a ticket with Plan lines (`marks`) under its Goal, if it may not; any but `- Plan: yes` first (AR0608).
// The approval of this plan.md counts only as its decision in the log: a plan question of this ticket whose later answer is the owner's own, naming his
// message (AR0664), picks option 1, its approval (AR0688), and approves the same commit (AR0665), so a line written by hand does not.
function unplanned(where: Project, folder: string, id: string, lines: readonly string[], planned: ReadonlySet<string>, marks: string[]): string | undefined {
	for (const line of marks) if (line.trimEnd() !== "- Plan: yes") return `${id}: its Goal line "${line.trim()}" is not "- Plan: yes", the one accepted form`;
	const plan = `${folder}/plan.md`;
	const now = blob(where.path, "HEAD", plan);
	if (now === undefined) return `${id} says "- Plan: yes" and has no committed plan.md; plan it first: arthur spawn --kind plan 'Ticket: ${folder}/ticket.md', then the owner's ok`;
	const approvals = lines.map((line) => APPROVED.exec(line)).filter((match): match is RegExpExecArray => match !== null && blob(where.path, match[1] ?? "", plan) === now);
	if (approvals.length === 0)
		return `${id}: its plan.md at HEAD is not one the owner approved: no "- YYYY-MM-DD: Plan approved by the owner: plan.md at <commit>" under its Decisions names a commit with this plan.md`;
	const log = decisions(readLog(where));
	const proved = approvals.some(([, commit, decision]) => {
		const found = log.find((each) => each.ask.id === decision && each.answers.at(-1)?.picked === 1);
		const answer = found?.answers.at(-1);
		return found?.ask.kind === "plan" && found.ask.ticket === id && answer?.message !== undefined && DECIDED.exec(answer.decided)?.[1] === commit;
	});
	if (!proved)
		return `${id}: the approval of its plan.md (${approvals.map(([, , decision]) => decision ?? "no decision id").join(", ")}) is no plan decision of ${id} in the decision log that the owner answered in his own message, picking option 1 and approving that commit; ask him: arthur decision ask --kind plan --ticket ${id} --budget <usd>`;
	return planned.has(plan) ? undefined : `${id}: the task needs the line Plan: ${plan}, so the worker follows the approved plan`;
}

// What the owner's budget decisions raise ticket `id`'s budget to, each by its answer: to a budget question of this ticket, the later answer the owner's own,
// naming his message, and picking option 1, which names the total, whatever its `--decided` says.
function raises(entries: readonly Entry[], id: string): ReadonlyMap<Entry, number> {
	return new Map(decisions(entries).flatMap(({ ask, answers }): [Answer, number][] => {
		const [answer, option = ""] = [answers.at(-1), ask.options[0]];
		if (ask.kind !== "budget" || ask.ticket !== id || answer?.message === undefined || answer.picked !== 1) return [];
		const total = TOTAL.exec(option)?.[1] ?? (NO_LIMIT.test(option) ? Infinity : undefined);
		return total === undefined ? [] : [[answer, Number(total)]];
	}));
}

// The last `Pre-approved by policy` line's budget, or the higher total the owner raised it to after it (AR0726), undefined when he set no limit. A raise is the
// line `arthur decision answer` wrote for it, word for word; the last such line counts, and a line written by hand does not.
function heldBudget(where: Project | undefined, id: string, lines: readonly string[]): number | undefined {
	const at = lines.findLastIndex((line) => PRE_APPROVED.test(line));
	if (at < 0) return undefined;
	const totals = new Map(Array.from(raises(where === undefined ? [] : readLog(where), id), ([answer, total]) => [decisionLine(answer as Answer), total]));
	const raised = lines.slice(at).flatMap((line) => totals.get(line) ?? []);
	const held = Math.max(Number(PRE_APPROVED.exec(lines[at] ?? "")?.[1]), ...raised.slice(-1));
	return held === Infinity ? undefined : held;
}

// The most the owner lets ticket `id`'s worker have (AR0914): the `--budget` of the plan question he approved last, or the higher total of his last budget
// decision after it; no limit when none was recorded. An approval he took back counts only when no other stands, so no later answer lifts the limit.
function approvedBudget(entries: readonly Entry[], id: string): number {
	const approved = decisions(entries).flatMap(({ ask: { kind, ticket, budgetUsd }, answers }) => {
		const answer = answers.findLast(({ picked }) => picked === 1);
		if (kind !== "plan" || ticket !== id || budgetUsd === undefined || answer === undefined) return [];
		return [{ budgetUsd, at: entries.indexOf(answer), stands: answer === answers.at(-1) }];
	}).toSorted((a, b) => a.at - b.at);
	const last = approved.findLast(({ stands }) => stands) ?? approved.at(-1);
	if (last === undefined) return Infinity;
	const raised = raises(entries, id);
	return Math.max(last.budgetUsd, ...entries.slice(last.at).flatMap((each) => raised.get(each) ?? []).slice(-1));
}

// Why an agent may not give a worker on `tickets` this budget, 0 being no limit: more than the owner approved for one of them (spawn-rules.ts asks).
export function aboveApproved(where: Project, tickets: readonly string[], budgetUsd: number): string | undefined {
	const entries = readLog(where);
	return [...new Set(paths(tickets).flatMap((path) => FEATURE.exec(path)?.[2] ?? []))].flatMap((id) => {
		const held = approvedBudget(entries, id);
		if ((budgetUsd || Infinity) <= held) return [];
		const [asked, option] = budgetUsd === 0 ? ["$0 (no limit)", "No limit"] : [`$${budgetUsd}`, "Raise to $<total>"];
		return [`the owner approved a budget of $${held} for ${id}, and an agent gives its worker at most that, not ${asked}: --budget ${held}, or his recorded budget decision, its option 1 naming the new total: arthur decision ask --kind budget --ticket ${id} --question '<why>' --option '${option}' --option 'Not yet'`];
	}).join("; ") || undefined;
}

// A worker gets at most the held budget, above 0 (0 on a free model, which spends nothing).
function overBudget(where: Project | undefined, id: string, lines: readonly string[], budgetUsd: number, free: boolean): string | undefined {
	const held = heldBudget(where, id, lines);
	if (held === undefined || ((budgetUsd > 0 || free) && budgetUsd <= held)) return undefined;
	return `${id} is pre-approved by policy; its worker gets at most $${held}, above 0, not $${budgetUsd}${budgetUsd === 0 ? " (no limit)" : ""}: --budget ${held}, or the owner's recorded and committed budget decision, its option 1 naming the new total: arthur decision ask --kind budget --ticket ${id} --question '<why>' --option 'Raise to $<total>' --option 'Not yet'`;
}

// The object id of `path` in `commit`, undefined when it has none there.
function blob(at: string, commit: string, path: string): string | undefined {
	const parsed = spawnSync("git", ["--no-replace-objects", "-C", at, "rev-parse", "--verify", "--quiet", `${commit}:${path}`], { encoding: "utf8" });
	return parsed.status === 0 ? parsed.stdout.trim() : undefined;
}

// The lines of a ticket.md's `## <name>` section, up to the next `## ` heading; autopilot.ts reads its sections with it too.
export function section(text: string, name: string): string[] {
	const lines = text.split("\n");
	const start = lines.findIndex((line) => line.trimEnd() === `## ${name}`);
	if (start < 0) return [];
	const end = lines.findIndex((line, at) => at > start && line.startsWith("## "));
	return lines.slice(start + 1, end < 0 ? undefined : end);
}

// The kind of a ticket.md, its Goal's first `- Kind:` line as written; undefined without one.
export const goalKind = (text: string): string | undefined => section(text, "Goal").flatMap((line) => /^- Kind:(.*)$/.exec(line)?.[1]?.trim() || [])[0];
