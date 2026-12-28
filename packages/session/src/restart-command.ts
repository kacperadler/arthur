import { rmSync } from "node:fs";
import { join } from "node:path";
import type { Host, PhoneFrom } from "@arthur/core/plugin";
import { agentUp, put, REQUEST, type Request, readRequest } from "./request.ts";
import { busy, due, RESTART_WAIT_SECONDS, restart } from "./restart.ts";
import { servicePid } from "./service.ts";
import { type Session, who } from "./sessions.ts";

// `arthur restart [fresh]` and the phone command `/restart [fresh]`, answered without the model (spec/roadmap.md, entries 36,
// 88 and 116): `/restart` restarts the session whose agent's chat it came from (the lead's in its chat, a role agent's in its
// own, matched by channel, bot and place as its messages are), the coordinator's for any other chat; `arthur restart` the
// session of the project it names (`--project`, an agent's own session by default), else the coordinator's; the coordinator's
// ends `arthur run` too while a restart is due or a plugin's `messages.stuck` says what is stuck (AR0799): docs/commands/restart.md.
export function registerRestart(host: Host, sessions: readonly Session[]): void {
	// The session a chat's /restart acts on: the agent whose chat is the channel, bot and place it came from, a chat naming no
	// bot being its channel's main one (`channel.main`); else the lead of the project the host resolved, else the coordinator.
	const sessionFrom = (from: PhoneFrom): Session => {
		const main = Object.fromEntries(host.collectEach("channel.main").flatMap((each) => ("error" in each ? [] : [[each.plugin, each.value]])));
		const found = sessions.find(({ chat }) => chat !== undefined && from.channel !== undefined && chat.plugin === from.channel && chat.place === from.place && (chat.instance ?? main[chat.plugin]) === from.instance);
		return found ?? sessions.find((each) => each.project === from.project) ?? (sessions[0] as Session);
	};
	const answer = (text: string, session: Session): { readonly code: number; readonly line: string } => {
		const word = text.trim();
		if (word !== "" && word !== "fresh") return { code: 2, line: "usage: /restart [fresh]" };
		const fresh = word === "fresh";
		const held = busy(host, true, session.project);
		if (held !== "") return { code: 1, line: `error: ${held}` };
		const pending = readRequest(session.folder);
		if (pending !== undefined && pending.then !== "compact") return { code: 1, line: `error: a restart is already on its way, asked by ${{ "/restart": "/restart", due: "the restart guard" }[pending.slot] ?? `freshAt ${pending.slot}`}` };
		// Only the coordinator's restart ends `arthur run` while a restart is due or something is stuck; a project agent's restarts that agent alone.
		const why = session.project === undefined ? due(host) : undefined;
		const stuck = session.project !== undefined ? [] : host.collectEach<unknown>("messages.stuck", {}).flatMap((answer) => ("error" in answer ? [`${answer.plugin}: messages.stuck failed: ${answer.error.message}`] : Array.isArray(answer.value) ? answer.value.filter((line) => typeof line === "string") : []));
		const run = (why !== undefined || stuck.length > 0) && servicePid(host.folder) !== undefined;
		const ends = why === undefined ? "; then arthur run ends, Arthur being stuck, and its service starts it again" : `; then arthur run ends, a restart being due (${why}), and its service starts it again on the new code`;
		const alone = why === undefined ? "; arthur run runs without its service, so only the coordinator restarts" : `; a restart is due (${why}), but arthur run runs without its service, so only the coordinator restarts and the restart stays due`;
		const also = `${why === undefined && stuck.length === 0 ? "" : run ? ends : alone}${stuck.length === 0 ? "" : `; stuck: ${stuck.join("; ")}`}`;
		const none = agentUp(session.folder) === undefined;
		const line = none
			? `no ${who(session)} is running, so no handoff is asked; its next start ${fresh ? "is a fresh conversation" : "goes on with --continue"}${also}`
			: `restarting${fresh ? " in a fresh conversation" : ""}: the ${who(session)} writes its handoff first, for at most ${RESTART_WAIT_SECONDS} s${also}; Restarted. follows`;
		// With no agent the restart is made at once, unless `arthur run` ends too: that is its own tick's, in its process.
		if (none && !run) {
			rmSync(join(session.folder, REQUEST), { force: true });
			restart(host, session, fresh, false);
			return { code: 0, line };
		}
		// A compaction still asked for gives way: the extension drops it once the file holds another request.
		const asked: Request = { then: fresh ? "fresh" : "restart", slot: "/restart", asked: Date.now(), waitSeconds: RESTART_WAIT_SECONDS, run };
		put(join(session.folder, REQUEST), JSON.stringify(asked));
		return { code: 0, line };
	};
	host.commands.register({
		name: "restart",
		doc: new URL("../docs/commands/restart.md", import.meta.url),
		run({ args, project }) {
			// The agent that asks restarts itself, a role agent never its lead; a `--project` naming another project still wins,
			// and names that project's lead. Orchestration's `actor` names the asking session, with no variable too (AR0882).
			const asking = host.collect<{ readonly actor: string } | undefined>("actor")[0]?.actor;
			const own = sessions.find((each) => each.name === asking && each.project === project);
			const session = own ?? sessions.find((each) => each.project === project) ?? (sessions[0] as Session);
			const { code, line } = args.length > 1 || (args.length === 1 && args[0] !== "fresh") ? { code: 2, line: "usage: arthur restart [fresh]" } : answer(args[0] ?? "", session);
			(code === 0 ? console.log : console.error)(line);
			return code;
		},
		phone: {
			about: "Restart this chat's agent (the coordinator, or a project agent in its chat) after its handoff, and arthur run too while a restart is due or something is stuck; /restart fresh starts a new conversation; refused while a job or a merge runs",
			reply: (text, from) => answer(text, sessionFrom(from)).line,
		},
	});
}
