import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";
import { BOARD_VIEW } from "./board-view.ts";
import type { Argument, Tool } from "./mcp-server.ts";

// The five tools that read Arthur's state for a T3 Code thread: docs/commands/mcp.md, "Tools".

// What orchestration's `decision.entries` answers, as far as `decisions` shows it (docs/plugin-api.md, "Provided names").
type Entry = { readonly record: string; readonly id: string; readonly kind: string; readonly ticket?: string; readonly question: string; readonly options: readonly string[] };

export const PROJECT: Argument = { type: "string", description: "A project's name; left out, the project whose repository this thread's folder belongs to" };

// The lines of a log `job_log` gives when the call names no number.
const LINES = 20;

// The project a call names, else `given`, the one `arthur mcp --project` names, else the one whose repository `from`, the thread's folder, belongs to.
export function threadProject(host: Host, from: string, given: string | undefined): (asked: unknown) => string {
	return (asked) => {
		const projects = host.board.projects();
		const names = projects.map((each) => each.name).join(", ");
		const name = asked ?? given;
		if (name !== undefined) {
			if (!projects.some((each) => each.name === name)) throw new Error(`unknown project ${name}; projects: ${names}`);
			return String(name);
		}
		const own = repository(from);
		const [only, ...more] = own === undefined ? [] : projects.filter((each) => repository(each.path) === own);
		// Two projects may share one repository: then the folder names neither.
		if (only === undefined || more.length > 0) throw new Error(`${from} belongs to the repository of ${only === undefined ? "no project" : `${more.length + 1} projects`}: give project, one of ${names}`);
		return only.name;
	};
}

// `from` and `given` as `threadProject` takes them.
export function readTools(host: Host, from: string, given: string | undefined): Tool[] {
	const projectOf = threadProject(host, from, given);
	return [
		{
			name: "board",
			description: "A project's ticket board, one line per ticket: id, status, kind, title. Every open ticket and the newest merged ones.",
			takes: { project: PROJECT, all: { type: "boolean", description: "true: every ticket, the merged and dropped ones too" } },
			view: BOARD_VIEW,
			run: ({ project, all }) => (all === true ? host.board.full(projectOf(project)) : host.board.digest(projectOf(project))),
		},
		{
			name: "ticket",
			description: "One ticket: its status, then its ticket.md, without the words quoted under its Decisions.",
			takes: { id: { type: "string", description: "The ticket's id, its project's prefix and a number" } },
			needs: ["id"],
			run({ id }) {
				const ticket = host.board.get(String(id).toUpperCase());
				const projects = host.board.projects();
				if (ticket === undefined) throw new Error(`${id}: on no project's board; projects: ${projects.map((each) => `${each.name} (${each.prefix})`).join(", ")}`);
				const root = projects.find((each) => each.name === ticket.project)?.path ?? "";
				return `${ticket.id} ${ticket.status}\n${unquoted(readFileSync(join(root, ticket.path), "utf8"))}`;
			},
		},
		{
			name: "jobs",
			description: "A project's agent jobs, one line each: ticket, kind, state, cost/budget, short id, reason. The newest first, the ended ones last.",
			takes: { project: PROJECT, state: { type: "string", description: "Only the jobs in this state", enum: ["blocked", "working", "idle", "ended"] } },
			run({ project, state }) {
				const name = projectOf(project);
				const jobs = host.jobs.list().filter((job) => job.project === name && (state === undefined || job.state === state));
				if (jobs.length === 0) return `no ${state === undefined ? "" : `${state} `}jobs of project ${name}`;
				const usd = (amount: string) => `$${Number(amount).toFixed(2)}`;
				const line = (job: (typeof jobs)[number]) => {
					const ticket = job.tickets.map((path) => /^spec\/features\/([A-Z]+\d+)-/.exec(path)?.[1]).find(Boolean) ?? "-";
					return `${ticket} ${job.kind} ${job.state} ${usd(job.cost)}/${usd(job.budget)} ${job.id.slice(-8)} ${job.reason}`.trimEnd();
				};
				return jobs.sort((a, b) => Number(a.state === "ended") - Number(b.state === "ended")).map(line).join("\n");
			},
		},
		{
			name: "job_log",
			description: "The last lines of a job's log: its tool calls, its agent's text as > lines, Arthur's notes. Ask for fewer lines when the answer is cut.",
			takes: { id: { type: "string", description: "The job's full id, or the short one jobs shows" }, lines: { type: "integer", description: `How many lines, ${LINES} when left out`, minimum: 1, maximum: 100 } },
			needs: ["id"],
			run({ id, lines = LINES }) {
				// The whole log, as a line left out needs the ones before it to be told.
				const said = unsteered(host.jobs.log(String(id), Number.MAX_SAFE_INTEGER)).slice(-Number(lines));
				return said.length === 0 ? `${id}: nothing in its log yet` : said.join("\n");
			},
		},
		{
			name: "decisions",
			description: "The questions that wait for the owner's answer in a project, one line each: id, kind, ticket, question, options. Only the owner answers them.",
			takes: { project: PROJECT },
			run({ project }) {
				const name = projectOf(project);
				const entries = host.call<readonly Entry[]>("decision.entries", { project: name });
				const over = new Set(entries.flatMap((each) => (each.record === "answer" || each.record === "close" ? [each.id] : [])));
				const open = entries.filter((each) => each.record === "ask" && !over.has(each.id));
				if (open.length === 0) return `no open decisions of project ${name}`;
				return open.map(({ id, kind, ticket, question, options }) => [id, kind, ...(ticket === undefined ? [] : [ticket])].join(" ").concat(`: ${question}`, ...options.map((each, at) => ` ${at + 1}. ${each}`)).replace(/\s+/g, " ")).join("\n");
			},
		},
	];
}

// The Git folder a checkout shares with its worktrees, T3 Code's own among them; undefined outside a repository.
function repository(folder: string): string | undefined {
	const git = spawnSync("git", ["-C", folder, "rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" });
	return git.status === 0 ? realpathSync(git.stdout.trim()) : undefined;
}

// A ticket.md without the owner's words: from its Decisions heading on, each entry loses what stands between its first and its
// last quotation mark, since a quote may hold more of them; one never closed loses the rest of the entry.
const unquoted = (text: string): string =>
	text.replace(/^#+[ \t]+Decisions\b[^]*/im, (decisions) => decisions.split(/^(?=[-*] )/m).map((entry) => entry.replace(/["“”„](?:[^]*["“”]|[^]*?(?=\n*$))/, "[quoted words left out]")).join(""));

// A job's log without what the owner may have written: the note of a continue and of each steer, and the note of the agent's
// start, whose arguments hold the whole instruction of a continue, over as many lines as it has. The next note ends those; a
// note the instruction itself quotes is older than the start.
const START = /\[arthur (\d{4}-\d\d-\d\dT[\d:.]+Z)\] agent: /;
const WORDS = /\[arthur \d{4}-\d\d-\d\dT[\d:.]+Z\] (arthur continue|steered \d+|undelivered steer \d+): /;
function unsteered(lines: readonly string[]): string[] {
	let started: string | undefined;
	return lines.filter((line) => {
		const at = /^\[arthur (\d{4}-\d\d-\d\dT[\d:.]+Z)\] /.exec(line)?.[1];
		if (started !== undefined && (at === undefined || at < started)) return false;
		started = START.exec(line)?.[1];
		return started === undefined && !WORDS.test(line);
	});
}
