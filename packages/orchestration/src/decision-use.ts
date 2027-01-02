import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";
import { projectOf } from "./decision-commands.ts";
import { policyOf } from "./decision-classes.ts";
import { type Decision, decisions, readLog } from "./decision-log.ts";
import type { Session } from "./sessions.ts";
import { recommendedBy } from "./silent.ts";

// What only the owner's recorded decision lets through (AR0355): `arthur merge`, a plain one (AR0665) or with `--unreviewed` or `--no-ci` (AR0503),
// which delivery asks of `decision.owner`; `arthur ticket status <id> planned`, which the core asks (AR0665); and `--budget 0` of `arthur spawn` or
// `arthur continue` on a paid model, the `decision` the core hands `beforeSpawn`. docs/commands/decision.md, "What only the owner's decision lets through".

// `what` the flag (`--` first) or the command, `kind` its kind, `use` what uses it; `ticket` the job's, `job` the job; `project` an outside write's (AR0785).
export type Use = { readonly id: string; readonly what: string; readonly kind: string; readonly ticket?: string; readonly job?: string; readonly use: string; readonly project?: string };

export function decisionUse(host: Host, sessions: readonly Session[]): void {
	host.provide("decision.owner", (asked: Use) => refusal(host, sessions, asked) || spend(host, asked));
	host.jobs.beforeSpawn(({ decision, tickets, id }) => {
		if (decision === undefined) return undefined;
		const [ticket] = tickets.flatMap((path) => /(?:^|\/)spec\/features\/([A-Z]+\d{4,})-/.exec(path)?.[1] ?? []);
		const asked = { id: decision, what: "--budget 0", kind: "budget", ticket, job: id, use: id === undefined ? "spawn" : `continue ${id}` };
		const why = refusal(host, sessions, asked);
		if (why !== "") return why;
		// The mark waits until nothing of the core may refuse the job (spawn-check.ts): a spawn or continue failed before spends nothing (AR0786, AR0811).
		return () => {
			const taken = spend(host, asked);
			if (taken !== "") throw new Error(taken);
		};
	});
}

// Why `asked` may not go on, "" when it may: its id names a question of its kind, of its ticket or job, the owner answered himself (the later counts),
// naming his message (AR0664), picking option 1 for a plan, merge or outside one (AR0677); a merge flag or outside key: `what` among its `--what` (AR0533,
// entry 123) and the write's project's log (`project`, AR0785); unused, `spend` writing the mark (the same merge or move to planned passes it again).
function refusal(host: Host, sessions: readonly Session[], { id, what, kind, ticket, job, use, project }: Use): string {
	const outside = kind === "outside";
	const [flag, approves] = [use.startsWith("merge ") && what.startsWith("--"), kind === "plan" || kind === "merge" || outside];
	const of = `${approves ? " --option '<the approval>'" : ""}${ticket !== undefined ? ` --ticket ${ticket}` : job !== undefined ? ` --job ${job}` : project !== undefined ? ` --project ${project}` : ""}${kind === "plan" ? " --budget <usd>" : ""}`;
	if (id === "") return `${what} needs the owner's decision: arthur decision ask --kind ${kind}${flag ? ` --what ${what}` : outside ? ` --what '${what}'` : ""} --question '<what he decides>'${of}, his answer recorded with arthur decision answer${approves ? " <its id> --picked 1" : ""}, then ${outside ? "the same command with" : what} --decision <its id>`;
	const upper = id.toUpperCase();
	let found: Decision | undefined;
	try {
		const where = projectOf(host, upper, sessions);
		found = decisions(readLog(where)).find((each) => each.ask.id === upper);
		if (found === undefined) return `${upper} is not in the decision log of project ${where.name}`;
		if (project !== undefined && where.name !== project) return `${upper} is in ${where.name}'s log, not project ${project}'s: ask with --project ${project}`;
	} catch (error) {
		return (error instanceof Error ? error.message : String(error)).split("\n")[0] ?? "";
	}
	const { ask, state, answers } = found;
	if (ask.kind !== kind) return `${upper} is a${ask.kind === "outside" ? "n" : ""} ${ask.kind} question, not ${kind}: ${what} takes a${outside ? "n" : ""} ${kind} decision`;
	if (state !== "answered") return `${upper} is ${state}, not answered by the owner`;
	const policy = policyOf(answers.at(-1));
	if (policy !== undefined) return `${upper} was answered by policy (${policy}), not by the owner`;
	if (recommendedBy(answers.at(-1)) !== undefined) return `${upper} was answered by recommendation (${recommendedBy(answers.at(-1))}), the owner's grant, not by the owner`;
	if (answers.at(-1)?.message === undefined) return `${upper} was answered without the owner's message behind it (recorded before AR0664): ask him again`;
	if (ask.ticket !== ticket || (ticket === undefined && ask.job !== job)) {
		const theirs = ask.ticket !== undefined ? `ticket ${ask.ticket}` : ask.job !== undefined ? `job ${ask.job}` : "no ticket and no job";
		return `${upper} is of ${theirs}, not of ${ticket !== undefined ? `ticket ${ticket}` : job !== undefined ? `job ${job}` : "a spawn of no ticket"}`;
	}
	const picked = answers.at(-1)?.picked;
	if (approves && picked !== 1) return `${upper} picked option ${picked ?? "none"}, not option 1, its approval "${ask.options[0] ?? ""}"`;
	if ((flag || outside) && !(ask.what ?? []).includes(what)) {
		const held = `${upper} lets through ${ask.what?.join(" and ") || (outside ? "no key" : "no merge flag")}, not ${what}: `;
		return held + (outside ? `this write is not the one he approved; ask the owner again with --what '${what}'` : `ask the owner for ${what} with arthur decision ask --kind merge --what ${what}`);
	}
	const mark = join(host.folder, "used", upper);
	const held = existsSync(mark) ? readFileSync(mark, "utf8") : undefined;
	if (held !== undefined && !/^(merge|planned) /.test(use)) return `${upper} was used already (${held}); ask the owner again`;
	return "";
}

// Marks `asked`'s decision used in `<folder>/used/<id>`, created whole or not at all; "" once it holds `use`, else why not.
function spend(host: Host, { id, use }: Use): string {
	const upper = id.toUpperCase();
	mkdirSync(join(host.folder, "used"), { recursive: true });
	try {
		writeFileSync(join(host.folder, "used", upper), use, { flag: "wx" });
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
		const held = readFileSync(join(host.folder, "used", upper), "utf8");
		if (!/^(merge|planned) /.test(use) || held !== use) return `${upper} was used already (${held}); ask the owner again`;
	}
	return "";
}
