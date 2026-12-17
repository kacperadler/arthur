import { mkdirSync } from "node:fs";
import { basename, join } from "node:path";
import type { Host } from "@arthur/core/plugin";

// The sessions this plugin keeps (spec/roadmap.md, entries 88 and 116): the coordinator's in the plugin's folder, and each
// agent orchestration runs (`orchestration.sessions`): the lead of a project in `agents/<project>/`, a role agent in
// `agents/<project>+<agent>/`, each folder named as orchestration's own for that session is, never built from the project's
// name, and each with its own handoff, request, `agent` pid, `context-use`, `turn-failed/` and `restarted.json`. Without
// orchestration's answer, the coordinator's alone (entries 35 to 38).

type Chat = { readonly plugin: string; readonly instance?: string; readonly place: string };
export type Session = { readonly name: string; readonly project?: string; readonly agent?: string; readonly chat?: Chat; readonly folder: string };

// Read once at setup, after orchestration's: the list does not change while `arthur run` runs. Each folder is made here, since
// orchestration starts the agents, whose extensions write in it, before this plugin's start.
export function sessionList(host: Host): Session[] {
	const listed = host.collect<readonly { readonly name: string; readonly project?: string; readonly agent?: string; readonly chat?: Chat; readonly folder?: string }[]>("orchestration.sessions").flat();
	const agents = listed.flatMap(({ name, project, agent, chat, folder }) =>
		project === undefined || chat === undefined || typeof folder !== "string" ? [] : [{ name, project, agent, chat, folder: join(host.folder, "agents", basename(folder)) }],
	);
	for (const { folder } of agents) mkdirSync(folder, { recursive: true });
	return [{ name: "coordinator", folder: host.folder }, ...agents];
}

// Where a session's notice goes: an agent's chat, by its bot, to its place; the coordinator's to every channel.
export const noticeAt = ({ chat }: Session) => (chat === undefined ? {} : { channel: chat.plugin, ...(chat.instance === undefined ? {} : { instance: chat.instance }), place: chat.place });

// How a session is named in the lines and replies about it.
export const who = ({ project, agent }: Session) => (project === undefined ? "coordinator" : agent === undefined ? `project agent of ${project}` : `role agent ${project}/${agent}`);
