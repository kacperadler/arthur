import type { Command, Host } from "@arthur/core/plugin";
import { redactValues } from "./credential.ts";
import { HOPS, keptChain } from "./hops.ts";
import { noticeAt, type Session, sessionOf } from "./sessions.ts";

// `arthur agent tell <coordinator|project|project/agent> '<text>'` (spec/roadmap.md, entries 86 and 118): one message from this
// session to another, emitted as `agent-told`, which every process that gets it queues in that session's inbox (inbox.ts), marked
// `[from <this session>]`, never the owner's word, and as a notice in that session's chat, which the owner reads along; refused
// past `HOPS` hops (hops.ts): docs/commands/agent.md.

const USAGE = "usage: arthur agent tell <coordinator|project|project/agent> '<text>'";
// Characters of a tell its notice shows.
const NOTICE_CHARS = 300;

// A session as `tell` names it: `coordinator`, `<project>` or `<project>/<agent>`.
const named = ({ name }: Session) => name.replace(/^agent:/, "");

export function agentCommand(host: Host, sessions: readonly Session[]): Command {
	return {
		name: "agent",
		doc: new URL("../docs/commands/agent.md", import.meta.url),
		run({ args }) {
			const [verb, name = "", ...words] = args;
			const said = words.join(" ").trim();
			if (verb !== "tell" || said === "") {
				console.error(USAGE);
				return 2;
			}
			const [from, to] = [sessionOf(sessions), sessions.find((each) => named(each) === name)];
			const refused = (why: string) => {
				console.error(`arthur agent tell: refused: ${why}`);
				return 1;
			};
			if (from === undefined) return refused("only a session of Arthur's tells another: the coordinator or a project agent, in its own omp");
			// Those there are, but the one asked for when it is this session.
			const others = sessions.filter((each) => each !== to).map(named).join(", ");
			if (to === undefined) return refused(`no agent ${name}; agents: ${others}`);
			if (to === from) return refused(`${name} is this session; tell another: ${others}`);
			const chain = [...keptChain(from.folder), from.name];
			if (chain.length > HOPS)
				return refused(`hop ${chain.length} of a talk between agents with no message of the owner or of Arthur in it, past the limit of ${HOPS}: ${[...chain, to.name].join(" -> ")}; ask the owner in your reply instead`);
			host.events.emit("agent-told", { to: to.name, from: from.name, text: said, hop: chain.length, chain });
			// Redacted before the cut, which would leave a part of a secret the event log no longer knows.
			const line = redactValues(said, host.secrets).replace(/[\s\u0085]+/g, " ");
			host.events.emit("notice", { text: `${from.name} to ${to.name}: ${[...line].slice(0, NOTICE_CHARS).join("")}`, ...noticeAt(to.chat) });
			console.log(`arthur agent tell: queued for ${to.name}, marked [from ${from.name}]`);
		},
	};
}
