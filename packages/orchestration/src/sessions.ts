import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe } from "@arthur/core";
import { insideJob } from "@arthur/core/inside-job";
import type { Host } from "@arthur/core/plugin";
import { PID_FILE, ps } from "./coordinator.ts";
import { agentsCap, type Coordinator, roleOptions } from "./orchestration-options.ts";

// The sessions `arthur run` keeps running (spec/roadmap.md, entries 23, 85 and 116): the coordinator's, then per project whose
// project file holds `orchestration.project({ chat, agents? })`, its project agent (the lead) and one role agent per `agents`
// entry, in the list's order. The lead lives in `<home>/orchestration/agents/<project>/`, in the tmux session
// `<coordinator's session>-<project>` on the coordinator's socket, `.` written `_` since tmux reads it in a target; a role
// agent in `agents/<project>+<agent>/` and `...-<project>+<agent>`. Neither `+` nor `/` can appear in a project's name
// (`arthur projects --help`) or an agent's, so `shop-app`'s lead and `shop`'s agent `app` never share a session, a folder or a
// tmux session. Every agent runs on `roles.project`'s model and thinking.

// Where a project agent talks: a channel plugin's place, through the bot `instance` names, else that plugin's main one.
export type Chat = { readonly plugin: string; readonly instance?: string; readonly place: string };
export type Session = { readonly name: string; readonly project?: string; readonly agent?: string; readonly chat?: Chat; readonly folder: string; readonly coordinator: Coordinator };
// What the inbox and the notices read of a session; the coordinator's first in a list.
export type Box = Pick<Session, "name" | "project" | "agent" | "chat" | "folder">;
// A project file's piece: its agents' chats, the most of its jobs in a run at once (spawn-rules.ts), or both.
export type Piece =
	| { readonly chat: Chat; readonly agents?: Readonly<Record<string, { readonly chat: Chat }>>; readonly maxAgents?: number }
	| { readonly chat?: undefined; readonly agents?: undefined; readonly maxAgents: number };
export type Listed = { readonly name: string; readonly pieces?: { readonly orchestration?: Piece } };

// An array is an object here too: its keys are indices, which no piece and no chat takes.
const fields = (value: unknown) => (typeof value === "object" && value !== null ? (value as Readonly<Record<string, unknown>>) : {});
const text = (value: unknown) => typeof value === "string" && value !== "";
// An agent's name: runs of lowercase letters and digits with single dashes between them, so it never holds `+`, `/` or `.`,
// nor a dash at an end or doubled, and `agent-<name>` always passes the core's role-name rule (roles.ts).
export const AGENT_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// A project's piece, `orchestration.project({ chat, agents?, maxAgents? })` or `{ maxAgents }` alone, checked before the plugin's
// setup: the lead's chat, one chat per role agent under `agents`, each name of `AGENT_NAME`'s form, and the project's own cap.
export function chatProblem(value: unknown): string | undefined {
	const { agents, maxAgents, ...lead } = fields(value);
	const one = (of: unknown): boolean => {
		const { chat, ...rest } = fields(of);
		const { plugin, instance, place, ...more } = fields(chat);
		return Object.keys(rest).length === 0 && Object.keys(more).length === 0 && text(plugin) && text(place) && (instance === undefined || text(instance));
	};
	const chatShape = "expected { chat: { plugin, instance?, place } }, each a non-empty string";
	const shape = "expected { chat: { plugin, instance?, place }, agents?: { <name>: { chat } }, maxAgents? }, each of a chat's a non-empty string, or { maxAgents } alone";
	const cap = maxAgents === undefined ? undefined : agentsCap(maxAgents);
	if (cap !== undefined) return `maxAgents: expected ${cap}, got ${describe(maxAgents)}`;
	if (agents !== undefined && !("chat" in lead)) return `agents needs chat beside it, the project's lead: role agents stand beside a lead, never alone, got ${JSON.stringify(value)}`;
	if (maxAgents !== undefined && Object.keys(lead).length === 0) return undefined;
	if (!one(lead) || (agents !== undefined && (typeof agents !== "object" || agents === null || Array.isArray(agents)))) return `${shape}, got ${JSON.stringify(value)}`;
	for (const [name, each] of Object.entries(fields(agents))) {
		if (!AGENT_NAME.test(name)) return `agents: an agent's name is lowercase letters, digits and dashes, never a dash at an end or doubled, got ${JSON.stringify(name)}`;
		if (!one(each)) return `agents.${name}: ${chatShape}, got ${JSON.stringify(each)}`;
	}
	return undefined;
}

// Two agents in one place of one channel would each hear the other's messages, so the second is refused, naming both. The bots'
// names are compared as written: which bot is a channel's main one `arthur doctor` asks, once every plugin is set up (orchestration.ts).
export function sessionList(host: Host, coordinator: Coordinator): Session[] {
	const { model, thinking } = roleOptions(host.options, "project");
	const list: Session[] = [{ name: "coordinator", folder: host.folder, coordinator }];
	const add = (project: string, chat: Chat, agent?: string) => {
		const same = list.find((each) => each.chat?.plugin === chat.plugin && each.chat.instance === chat.instance && each.chat.place === chat.place);
		if (same !== undefined) {
			const who = agent === undefined ? `project ${project}` : `project ${project}, agent ${agent}`;
			const whose = same.agent === undefined ? `project ${same.project}` : `agent ${same.agent} of ${same.project}`;
			throw new Error(`${who}: orchestration.project(...): its chat ${JSON.stringify(chat)} is ${whose}'s too; each agent needs a place of its own`);
		}
		const base = agent === undefined ? project : `${project}+${agent}`;
		const session = `${coordinator.session}-${base.replaceAll(".", "_")}`;
		list.push({ name: `agent:${project}${agent === undefined ? "" : `/${agent}`}`, project, agent, chat, folder: join(host.folder, "agents", base), coordinator: { ...coordinator, model: model as string | undefined, thinking, session } });
	};
	for (const { name, pieces } of host.collect<readonly Listed[]>("projects").flat()) {
		const piece = pieces?.orchestration;
		if (piece?.chat === undefined) continue;
		add(name, piece.chat);
		for (const [agent, each] of Object.entries(piece.agents ?? {})) add(name, each.chat, agent);
	}
	return list;
}

// The session this process runs in: by the folder its supervisor set, else, for a process without that variable (omp's eval
// kernel gets a short list of its own, AR0882), by the nearest of its parents that is a session's live agent. Undefined
// outside every session: a terminal, and a job, whatever runs above it.
export function sessionOf(list: readonly Session[], env: NodeJS.ProcessEnv = process.env): Session | undefined {
	if (env.ARTHUR_ORCHESTRATION_FOLDER) return list.find((each) => each.folder === env.ARTHUR_ORCHESTRATION_FOLDER);
	// The coordinator's folder, first in the list, is `<home>/orchestration`.
	if (insideJob(dirname((list[0] as Session).folder), undefined, env) !== undefined) return undefined;
	const agents = new Map(list.map((each) => [agentOf(each.folder), each]));
	return ancestors().map((each) => agents.get(each)).find((each) => each !== undefined);
}

// Whether this process runs in an agent's session; the variable alone marks that of a removed agent, which runs on until `arthur run` starts again.
export const inAgent = (list: readonly Session[]): boolean => Boolean(process.env.ARTHUR_ORCHESTRATION_FOLDER) || sessionOf(list) !== undefined;

// The agent a session's pid file names, `<pid> <start time>` (coordinator.ts); "" without a file that reads.
function agentOf(folder: string): string {
	try {
		return readFileSync(join(folder, PID_FILE), "utf8").trim();
	} catch {
		return "";
	}
}

// This process's parents, the nearest first, each as a pid file names its agent; `ps` reads them once per command.
let above: readonly string[] | undefined;
function ancestors(): readonly string[] {
	if (above !== undefined) return above;
	const rows = ps(["-A", "-o", "pid=,ppid=,lstart="]).split("\n");
	const table = new Map(rows.map((row) => /^ *(\d+) +(\d+) +(.*\S)/.exec(row)).flatMap((row) => (row === null ? [] : [[row[1], { parent: row[2] as string, since: row[3] }] as const])));
	const found: string[] = [];
	// A process seen is dropped: some systems list pid 0 as its own parent.
	for (let pid = String(process.ppid), each = table.get(pid); each !== undefined; pid = each.parent, each = table.get(pid)) {
		found.push(`${pid} ${each.since}`);
		table.delete(pid);
	}
	above = found;
	return found;
}

// The session a message goes to: the agent whose chat is the channel, bot and place it came from, or, for no channel, the lead of
// the project it names (where a job with no owner is heard, owners.ts); else the coordinator, first in the list (entry 86). A chat
// that names no bot is its channel's main one, whose name `main` holds by channel (`channel.main`), none for an unnamed one.
export function sessionFor<T extends Pick<Session, "project" | "chat">>(list: readonly T[], to: Readonly<Record<string, unknown>>, main: Readonly<Record<string, unknown>> = {}): T {
	const found = list.find(({ project, chat }) => chat !== undefined && (to.channel === undefined ? project === to.project : chat.plugin === to.channel && (chat.instance ?? main[chat.plugin]) === to.instance && chat.place === to.place));
	return found ?? (list[0] as T);
}

// `main` for `sessionFor`, asked each time it is needed: a channel may set up after this plugin.
export const mainBots = (host: Pick<Host, "collectEach">): Record<string, unknown> =>
	Object.fromEntries(host.collectEach("channel.main").flatMap((each) => ("error" in each ? [] : [[each.plugin, each.value]])));

// Where a notice of an agent's goes: its chat's channel, bot and place; nothing for the coordinator's, which every channel sends.
export const noticeAt = (chat: Chat | undefined): { readonly channel?: string; readonly instance?: string; readonly place?: string } =>
	chat === undefined ? {} : { channel: chat.plugin, ...(chat.instance === undefined ? {} : { instance: chat.instance }), place: chat.place };

// How the starts of every session `arthur run` supervises go: one at a time, each after the one before it ended, so two agents
// never refresh the shared login at once.
export type Turns = <T>(start: () => Promise<T>) => Promise<T>;
export function oneAtATime(): Turns {
	let last: Promise<unknown> = Promise.resolve();
	return (start) => {
		const next = last.then(start);
		last = next.catch(() => {});
		return next;
	};
}