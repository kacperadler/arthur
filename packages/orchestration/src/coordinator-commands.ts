import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Command, Host } from "@arthur/core/plugin";
import { coordinatorContext } from "./context.ts";
import { printed } from "./context-message.ts";
import { pane, STOPPED, tmux } from "./coordinator.ts";
import type { Session } from "./sessions.ts";

// `arthur attach [<project>[/<agent>]]` and `arthur coordinator stop|context [<project>[/<agent>]]` (spec/roadmap.md, entries
// 23, 25, 85 and 116): the coordinator's session without an argument, a project's agent's (the lead's) with a project, a role
// agent's with `<project>/<agent>`: docs/commands/attach.md and coordinator.md.

export function coordinatorCommands(host: Host, list: readonly Session[]): Command[] {
	// `<project>` or `<project>/<agent>` as the commands and their refusals write a session.
	const target = ({ project, agent }: Session) => (agent === undefined ? project : `${project}/${agent}`);
	// The session the argument names, else the refusal: an unknown agent names the project's agents, an unknown project the
	// projects with an agent.
	const named = (command: string, asked: string | undefined): Session | string => {
		const found = list.find((each) => target(each) === asked);
		if (found !== undefined) return found;
		const [project = "", agent] = (asked ?? "").split("/");
		if (agent !== undefined && list.some((each) => each.project === project && each.agent === undefined)) {
			const agents = list.flatMap((each) => (each.project === project && each.agent !== undefined ? [each.agent] : []));
			return `arthur ${command}: project ${project} has no agent ${agent} (no agents: { ${agent}: { chat } } in its orchestration.project(...)); its agents: ${agents.join(", ") || "none"}`;
		}
		const agents = list.flatMap((each) => (each.agent === undefined ? (each.project ?? []) : [])).join(", ") || "none";
		return `arthur ${command}: project ${project} has no agent (no orchestration.project({ chat }) in its project file); projects with one: ${agents}`;
	};
	const where = ({ coordinator }: Session) => `tmux session ${coordinator.session} (socket ${coordinator.socket})`;
	// How a refusal or a line names a session's agent.
	const of = (session: Session) => (session.project === undefined ? "coordinator" : session.agent === undefined ? `agent of project ${session.project}` : `agent ${target(session)}`);
	return [
		{
			name: "attach",
			doc: new URL("../docs/commands/attach.md", import.meta.url),
			run({ args }) {
				const session = args.length > 1 ? undefined : named("attach", args[0]);
				if (typeof session !== "object") {
					console.error(session ?? "usage: arthur attach [<project>[/<agent>]]");
					return session === undefined ? 2 : 1;
				}
				if (pane(session.coordinator) === "none") {
					const asked = `arthur coordinator stop${session.project === undefined ? "" : ` ${target(session)}`}`;
					const why = existsSync(join(session.folder, STOPPED)) ? `${asked} stopped it until arthur run starts again` : "arthur run starts it";
					console.error(`arthur attach: no ${of(session)}: ${where(session)} is not running; ${why}`);
					return 1;
				}
				return tmux(session.coordinator, ["attach-session", "-t", `=${session.coordinator.session}`], true).status ?? 1;
			},
		},
		{
			name: "coordinator",
			doc: new URL("../docs/commands/coordinator.md", import.meta.url),
			run({ args }) {
				// `--parts`, the context extension's: the context as one line of JSON, the system prompt's part apart from what changes.
				const parts = args[0] === "context" && args.at(-1) === "--parts";
				const [verb, project, ...more] = parts ? args.slice(0, -1) : args;
				const session = (verb !== "stop" && verb !== "context") || more.length > 0 ? undefined : named(`coordinator ${verb}`, project);
				if (typeof session !== "object") {
					console.error(session ?? "usage: arthur coordinator stop [<project>[/<agent>]] | context [<project>[/<agent>]] [--parts]");
					return session === undefined ? 2 : 1;
				}
				if (verb === "context") {
					const context = coordinatorContext(host, session.project === undefined ? { sessions: list } : { project: session.project, agent: session.agent });
					console.log(parts ? JSON.stringify(context) : printed(context));
					return 0;
				}
				const records = session.project === undefined ? [] : host.jobs.list();
				const running = host.jobs.running().filter((id) => session.project === undefined || records.some((job) => job.id === id && job.project === session.project));
				if (running.length > 0) {
					const jobs = `${running.length} job${running.length === 1 ? "" : "s"}${session.project === undefined ? "" : ` of ${session.project}`} running: ${running.join(", ")}`;
					const hears = session.project === undefined ? "the coordinator is who hears their end" : `the agent of project ${session.project} directs them`;
					console.error(`arthur coordinator stop: refused: ${jobs}; ${hears}; stop them first (arthur stop <id>, or arthur stopall)`);
					return 1;
				}
				// The mark first, so `arthur run` does not start it again once its session is gone.
				mkdirSync(session.folder, { recursive: true });
				writeFileSync(join(session.folder, STOPPED), "");
				const ended = tmux(session.coordinator, ["kill-session", "-t", `=${session.coordinator.session}`]).status === 0;
				console.log(`arthur coordinator stop: ${where(session)} ${ended ? "ended" : "was not running"}; it stays stopped until arthur run starts again`);
			},
		},
	];
}
