import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Host, PhoneFrom, Plugin } from "@arthur/core/plugin";
import { actor } from "./actor.ts";
import { agentCommand } from "./agent-command.ts";
import { talkDoctor } from "./agent-talk.ts";
import { autopilot } from "./autopilot.ts";
import { blockedNotice } from "./blocked-notice.ts";
import { boardCommands } from "./board-commands.ts";
import { coordinatorContext } from "./context.ts";
import { printed } from "./context-message.ts";
import { extensions, FRESH, supervise, tmux } from "./coordinator.ts";
import { coordinatorCommands } from "./coordinator-commands.ts";
import { decisionCommands } from "./decision-commands.ts";
import { decisionHooks } from "./decision-hooks.ts";
import { decisionUse } from "./decision-use.ts";
import { inbox } from "./inbox.ts";
import { type McpOptions, mcpServers } from "./mcp.ts";
import { checkOptions, coordinatorOptions } from "./orchestration-options.ts";
import { keepOwners } from "./owners.ts";
import { paperCheck } from "./paper-check.ts";
import { plans } from "./plans.ts";
import { type Chat, chatProblem, mainBots, oneAtATime, type Piece, type Session, sessionFor, sessionList, sessionOf } from "./sessions.ts";
import { silentMode } from "./silent.ts";
import { spawnRules } from "./spawn-rules.ts";
import { stuckLines, watchdog } from "./watchdog.ts";

// The orchestration plugin (spec/roadmap.md, entry 23), required by the host: the coordinator's process, kept running by
// `arthur run`; its inbox (entry 24, inbox.ts); its role and its context (entry 25, context.ts); `arthur attach`
// and `arthur coordinator stop|context` (coordinator-commands.ts); the board's phone commands `/board`, `/task`
// and `/plan` (board-commands.ts); `maxAgents` and each role's model (entry 26, spawn-rules.ts); the notice of a job
// blocked on the owner (entry 27, blocked-notice.ts); the planning of large tickets (entry 28, plans.ts); autopilot (entry 29,
// autopilot.ts); the silent mode (entry 47, silent.ts); tmux as its `arthur doctor` requirement (entry 80); the morning
// report (entry 65): with `morningReport.at`, an action schedule sends the coordinator with roles/coordinator/morning-report.md;
// and the decision log (entry 96, decision-log.ts), `arthur decision` and `arthur decisions`, with what only the owner's decision lets through (decision-use.ts); the merge's check of a worker's branch (paper-check.ts); `actor`, who acts in a session (entry 99, actor.ts);
// and a project agent per project whose file holds `orchestration.project({ chat })`, its `arthur doctor` line that its chat's plugin sends and no other agent has its chat (entry 85, sessions.ts);
// its chat's and plugin messages and `arthur agent tell`'s, at most 4 in a row, in its inbox (entries 86 and 118, inbox.ts, agent-command.ts, hops.ts);
// role agents beside the lead, `orchestration.project({ chat, agents })`, each one more supervised omp in its own chat with the role `agent-<name>` (entry 116, sessions.ts); with `agentTalk`, what agents write to each other in a channel of its own (agent-talk.ts);
// each job owned by the session that started it, which gets its end, its blocked notice and the messages naming it (entry 117, owners.ts);
// and for the session plugin, the list of sessions and the restart of each by its name (entries 88 and 116); and the watchdog of
// `arthur run`, with its lines of what is stuck for `/jobs` and `/restart` (AR0799, watchdog.ts).

export type OrchestrationOptions = {
	readonly enabled?: boolean;
	readonly maxAgents?: number;
	readonly coordinator?: {
		readonly model?: string;
		readonly thinking?: string;
		readonly tmux?: { readonly session?: string; readonly socket?: string };
		readonly exitWaitSeconds?: number;
		readonly restartDelaySeconds?: number;
	};
	// A role's `model` and `thinking`, the worker's `thinkingByKind` too; `quick` takes only a `model`, omp's quick model (`--smol`) for every job and the coordinator.
	readonly roles?: Readonly<Record<string, { readonly model?: string | readonly string[]; readonly thinking?: string; readonly thinkingByKind?: Readonly<Record<string, string | undefined>> }>>;
	// MCP servers by name, and which go to every role and which to a given role (mcp.ts).
	readonly mcp?: McpOptions;
	readonly plan?: { readonly budgetUsd?: number };
	readonly autopilot?: { readonly budgetUsd?: number; readonly budgetMaxUsd?: number };
	readonly morningReport?: { readonly at?: string };
	readonly agentTalk?: { readonly plugin: string; readonly place: string };
};

export function orchestration(options: OrchestrationOptions = {}): Plugin {
	let place: { readonly sessions: readonly Session[]; readonly agent: string; readonly host: Host } | undefined;
	let supervisors: { stop(): Promise<void> }[] = [];
	let messages: ReturnType<typeof inbox> | undefined;
	let dog: ReturnType<typeof watchdog> | undefined;
	let unsent: (() => void) | undefined;
	return {
		name: "orchestration",
		module: import.meta.url,
		options,
		// Set up after schedule when it is loaded, so the morning report (entry 65) can register with it, and after projects, whose
		// list holds the pieces; both stay optional.
		after: ["schedule", "projects"],
		check: checkOptions,
		piece: chatProblem,
		// One requirement of `arthur doctor` (entry 80), checked also while the load refuses: there is no coordinator without tmux.
		doctor: () => [
			{
				name: "tmux",
				check: () => {
					const shown = spawnSync("tmux", ["-V"], { encoding: "utf8", timeout: 10_000 });
					if (shown.status === 0) return "ok";
					const code = (shown.error as NodeJS.ErrnoException | undefined)?.code;
					return `missing: ${code === "ENOENT" ? "tmux not found on PATH" : `tmux -V: ${shown.error?.message ?? (shown.stderr.trim() || `exit code ${shown.status}`)}`}`;
				},
				costs: "no coordinator",
				fix: "sudo apt-get install -y tmux (docs/setup.md, step 2)",
				critical: true,
			},
		],
		setup(host) {
			const coordinator = coordinatorOptions(host.options);
			const { agent } = host;
			const sessions = sessionList(host, coordinator);
			place = { sessions, agent, host };
			messages = inbox(host, sessions);
			// For the watchdog, the core's `/jobs` and session's `/restart`: what of the owner's messages and Arthur's replies is stuck.
			host.provide("messages.stuck", stuckLines(host, sessions, messages));
			keepOwners(host, sessions);
			dog = watchdog(host, sessions);
			unsent = blockedNotice(host, sessions);
			spawnRules(host, coordinator, sessions);
			plans(host);
			autopilot(host, () => sessionOf(sessions)?.project);
			silentMode(host, sessions);
			decisionHooks(host);
			decisionUse(host, sessions);
			paperCheck(host);
			host.provide("actor", actor(sessions));
			// For the core's `arthur send`: the chat of the project agent whose session this process runs in; none in any other.
			host.provide("actor.chat", () => sessionOf(sessions)?.chat);
			// For the core's CLI: that agent's project, the default of a command that names none, ARTHUR_PROJECT unset too (AR0882).
			host.provide("actor.project", () => sessionOf(sessions)?.project);
			// For the core's phone commands: the project whose agent gets the messages of the place `/name text` came from, as the inbox routes them.
			host.provide("chat.project", ({ channel, instance, place }: PhoneFrom) => sessionFor(sessions, { channel, instance, place }, mainBots(host)).project);
			const at = (host.options as OrchestrationOptions).morningReport?.at;
			const report = { id: "report", at, option: "morningReport.at", action: { message: "Write the morning report.", procedure: fileURLToPath(new URL("../roles/coordinator/morning-report.md", import.meta.url)) } };
			if (at !== undefined && host.collect("schedule.register", host.name, [report], host.package).length === 0)
				throw new Error("morningReport.at needs the schedule plugin, which sends the morning report; add schedule() to the config's plugins, or leave morningReport out");
			// Read like every role, its tone file too since it talks with the owner; no kind spawns it, `arthur run` starts it. A role
			// agent's role is `agent-<name>` on the same file (entry 116), so its brief is the project override `agent-<name>.md` and its
			// tone `agent-<name>.personality.md`, else `personality.md`, with no new reader.
			host.jobs.registerRole({ name: "coordinator", file: new URL("../roles/coordinator.md", import.meta.url), criteria: ["styleguide", "autopilot", "report"], personality: true });
			const project = new URL("../roles/project.md", import.meta.url);
			for (const name of ["project", ...new Set(sessions.flatMap((each) => (each.agent === undefined ? [] : [`agent-${each.agent}`])))])
				host.jobs.registerRole({ name, file: project, criteria: ["styleguide", "autopilot", "report"], personality: true });
			const chats = sessions.flatMap(({ project, agent, chat }) => (project === undefined || chat === undefined ? [] : [{ project: agent === undefined ? project : `${project}/${agent}`, ...chat }]));
			// For a channel's `arthur doctor` lines and discord's rule of which bot reads a channel (AR0905): every agent's chat,
			// `{ project, plugin, instance?, place }`, `project` being `<project>/<agent>` for a role agent's.
			host.provide("orchestration.chats", () => chats);
			// A chat its plugin cannot send to would leave its agent mute; `channel.send` with no file is refused before anything is sent.
			const senders = () => host.collectEach("channel.send", { files: [] }).map((answer) => answer.plugin);
			// The agent that hears a chat, as "chat of" names one: an earlier one when both chats are one place of one bot, one naming
			// its channel's main bot and one no bot, which the load lets through, since a channel answers `channel.main` only once set up.
			const hears = ({ plugin, instance, place }: Chat, main = mainBots(host)) => {
				const { project, agent } = sessionFor(sessions, { channel: plugin, instance: instance ?? main[plugin], place }, main);
				return agent === undefined ? project : `${project}/${agent}`;
			};
			if (chats.length > 0)
				host.provide("doctor", () =>
					talkDoctor(host.options, senders).concat(chats.map(({ project, ...chat }) => ({
						name: `chat of ${project}`,
						check: () => {
							const [main, { plugin }] = [mainBots(host), chat];
							const other = hears(chat, main);
							if (other !== project) return `missing: its chat ${JSON.stringify(chat)} is ${other}'s too, ${plugin}'s main bot being ${main[plugin]}; each agent needs a place of its own`;
							return senders().includes(plugin) ? "ok" : `missing: ${plugin} provides no channel.send; plugins that do: ${senders().join(", ") || "none"}`;
						},
						costs: `no agent of project ${project}, nor arthur run`,
						get fix() {
							const other = hears(chat);
							if (other !== project) return `name another place or bot in the chat of ${project}'s orchestration.project(...), or of ${other}'s`;
							return `enable the ${chat.plugin} plugin in arthur.config.ts, or name a channel plugin in the chat of ${project}'s orchestration.project(...)`;
						},
						critical: true,
					}))),
				);
			for (const command of [...coordinatorCommands(host, sessions), agentCommand(host, sessions)]) host.commands.register(command);
			// For the session plugin (roadmap 88 and 116): each session `arthur run` keeps, the coordinator's first,
			// `{ name, project?, agent?, chat?, folder }`, a role agent's `name` being `agent:<project>/<agent>`.
			host.provide("orchestration.sessions", () => sessions.map(({ name, project, agent, chat, folder }) => ({ name, project, agent, chat, folder })));
			// For another plugin (session's /restart and fresh start): ends the session `session` names, the coordinator's by default,
			// which `arthur run` starts again; a fresh one, without `--continue`, after the mark. Running jobs are the caller's to check.
			host.provide("coordinator.restart", (asked: { readonly fresh?: unknown; readonly session?: unknown } = {}) => {
				const session = sessions.find((each) => each.name === (asked.session ?? "coordinator"));
				if (typeof asked.fresh !== "boolean" || session === undefined)
					throw new Error(`coordinator.restart: expected { fresh: true | false, session?: one of ${sessions.map((each) => each.name).join(", ")} }, got ${JSON.stringify(asked)}`);
				if (asked.fresh) writeFileSync(join(session.folder, FRESH), "");
				tmux(session.coordinator, ["kill-session", "-t", `=${session.coordinator.session}`]);
			});
			// For develop's `arthur eval`: the context in a copy of the main project's repository, at an instant, with a scenario's plugin lines (context.ts).
			host.provide("coordinator.checkoutContext", (asked: { readonly [key in "root" | "at" | "context" | "agent"]?: unknown } = {}) => {
				const { root, at, context, agent } = asked, lines = typeof context === "object" && context !== null && !Array.isArray(context) && Object.values(context).every((text) => typeof text === "string");
				if (typeof root !== "string" || !(at instanceof Date) || !lines || (agent !== undefined && typeof agent !== "boolean")) throw new Error(`coordinator.checkoutContext: expected { root: a folder, at: a Date, context: { <plugin>: <text> }, agent?: a boolean }, got ${JSON.stringify(asked)}`);
				return printed(coordinatorContext(host, { checkout: { root, at, context: context as Record<string, string>, agent } }));
			});
			for (const command of [...boardCommands(host), ...decisionCommands(host, sessions)]) host.commands.register(command);
		},
		start() {
			unsent?.();
			messages?.start();
			dog?.start();
			if (place === undefined) return;
			const { sessions, agent, host } = place;
			const turns = oneAtATime();
			supervisors = sessions.map(({ name, project, agent: role, folder, coordinator }) => {
				const added = extensions(host.collectEach("coordinator.extension", { session: name }));
				return supervise(coordinator, folder, agent, added, mcpServers(host.options, host.env, project === undefined ? "coordinator" : "project"), { project, agent: role, turns });
			});
		},
		async stop() {
			dog?.stop();
			await Promise.all(supervisors.map((each) => each.stop()));
			messages?.stop();
		},
	};
}

// A project file's piece: `orchestration.project({ chat: { plugin: "telegram", place: "42" }, agents: { marketing: { chat } }, maxAgents: 2 })`,
// its own agent (the lead) in that chat, one role agent per `agents` entry, each in its own chat (roadmap 116), and its own cap (AR0892).
orchestration.project = (piece: Piece) => ({ orchestration: piece });
