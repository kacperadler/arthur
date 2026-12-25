import type { Host } from "@arthur/core/plugin";
import { type Decision, decisions, oneLine, readLog } from "./decision-log.ts";

// The decision log in the coordinator's context (spec/roadmap.md, entry 96): every open question of every project, or of
// `only` alone in its agent's (entry 87), its id, when it was asked and the question, and under it up to 5 answered
// decisions like it: the same kind first, then the most words shared with the question, the newest on a tie. No open question,
// no section; a log broken by hand is one line. `answered`: the decisions of the projects `shared`, those with role agents,
// answered at `since` (ms) or later, newest first, so an answer the owner gave one agent reaches the session that asked (117).

const LIKE = 5;
const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []);

export function decisionContext(host: Host, only: string | undefined, shared: ReadonlySet<string>, since: number): { readonly open: string; readonly answered: string } {
	const lines: string[] = [];
	const given: { readonly at: number; readonly line: string }[] = [];
	const when = (at: string) => (({ time, day, date }) => `${time} on ${day} ${date}`)(host.clock.local(new Date(at)));
	const on = ({ ticket, job }: Decision["ask"]) => [ticket === undefined ? "" : `, ticket ${ticket}`, job === undefined ? "" : `, job ${job}`].join("");
	for (const project of host.collect("projects").length === 0 ? [] : host.board.projects().filter(({ name }) => only === undefined || name === only)) {
		let all: Decision[];
		try {
			all = decisions(readLog(project));
		} catch (error) {
			lines.push(`- project ${project.name}: its decision log was not read: ${(error instanceof Error ? error.message : String(error)).split("\n")[0]}`);
			continue;
		}
		const answered = all.filter((each) => each.state === "answered");
		for (const { ask } of all.filter((each) => each.state === "open")) {
			lines.push(`- ${ask.id}, ${ask.kind}${on(ask)}, open since ${when(ask.time)}: ${oneLine(ask.question)}`);
			const mine = words(ask.question);
			const like = answered
				.map((each) => ({ each, kind: each.ask.kind === ask.kind ? 1 : 0, shared: [...words(each.ask.question)].filter((word) => mine.has(word)).length, at: Date.parse(each.answers.at(-1)?.time ?? "") }))
				.filter(({ kind, shared }) => kind + shared > 0)
				.sort((a, b) => b.kind - a.kind || b.shared - a.shared || b.at - a.at)
				.slice(0, LIKE);
			for (const { each } of like) lines.push(`  - like it, ${each.ask.id} of ${each.answers.at(-1)?.time.slice(0, 10)}: ${oneLine(each.ask.question)} → ${each.answers.at(-1)?.decided}`);
		}
		for (const { ask, answers } of shared.has(project.name) ? answered : []) {
			const { time = "", decided } = answers.at(-1) ?? {};
			const at = Date.parse(time);
			if (at >= since) given.push({ at, line: `- ${ask.id}, ${ask.kind}${on(ask)}, answered ${when(time)}: ${oneLine(ask.question)} → ${decided}` });
		}
	}
	return { open: lines.join("\n"), answered: given.sort((a, b) => b.at - a.at).map((each) => each.line).join("\n") };
}
