import type { Command, Host } from "@arthur/core/plugin";
import { talkChat } from "./agent-talk.ts";
import { redactValues } from "./credential.ts";
import { HOPS, keptChain } from "./hops.ts";
import { noticeAt, type Session, sessionOf } from "./sessions.ts";

// `arthur agent tell <coordinator|project|project/agent> '<text>'` (spec/roadmap.md, entries 86 and 118): one message from this
// session to another, emitted as `agent-told`, which every process that gets it queues in that session's inbox (inbox.ts), marked
// `[from <this session>]`, never the owner's word, and as a notice in that session's chat, or whole in the channel `agentTalk`
// names (agent-talk.ts), which the owner reads along; refused past `HOPS` hops (hops.ts): docs/commands/agent.md.

const USAGE = "usage: arthur agent tell <coordinator|project|project/agent> '<text>'";
// Characters of a tell a notice in the owner's channels shows.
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
			// Redacted before the cut, which would leave a part of a secret the event log no longer knows.
			const whole = redactValues(said, host.secrets);
			const line = [...whole.replace(/[\s\u0085]+/g, " ")].slice(0, NOTICE_CHARS).join("");
			const talk = talkChat(host.options, from.chat);
			if (chain.length > HOPS) {
				if (talk !== undefined) host.events.emit("notice", { text: `${from.name} to ${to.name}: not sent, past the limit of ${HOPS} messages between agents with none of yours: ${line}`, ...noticeAt(from.chat) });
				return refused(`hop ${chain.length} of a talk between agents with no message of the owner or of Arthur in it, past the limit of ${HOPS}: ${[...chain, to.name].join(" -> ")}; ask the owner in your reply instead`);
			}
			host.events.emit("agent-told", { to: to.name, from: from.name, text: said, hop: chain.length, chain });
			const head = `${from.name} to ${to.name}: `;
			host.events.emit("notice", talk === undefined ? { text: `${head}${line}`, ...noticeAt(to.chat) } : { text: `${head}${whole}`, agentTalk: from.name, ...noticeAt(talk) });
			console.log(`arthur agent tell: queued for ${to.name}, marked [from ${from.name}]`);
		},
	};
}
