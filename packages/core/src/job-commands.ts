import type { Command } from "./commands.ts";
import { amount, parseFlags, text } from "./flags.ts";
import { followJob } from "./job-follow.ts";
import { findJob } from "./job-records.ts";
import { field, STATES } from "./job-state.ts";
import type { JobRunner } from "./jobs.ts";

// `arthur stop`, `continue` and `steer` (spec/roadmap.md, entry 14), `arthur jobs`, `prune` and `stopall` (entry 15), on a
// job's full or short id, on another machine there (entry 22); `/jobs`, `/steer <id> <text>` and `/stopall` on a channel.
// `home` and `jobs` throw when the config did not load, since the record lives in the configured home folder; `emit` logs the
// core's event, `job-steered` once a steer is queued or a continue started (AR0569); `stuck` is what `/jobs` adds under its
// list, the plugins' `messages.stuck` lines (AR0799).

const USAGE = {
	stop: "usage: arthur stop <id>",
	continue: "usage: arthur continue <id> <instruction> [--budget <usd> [--decision <id>]] [--ignore-restart]",
	steer: "usage: arthur steer <id> <text>",
	jobs: "usage: arthur jobs [--state <state> | --follow <id>]",
	prune: "usage: arthur prune (<id>... | --all)",
	stopall: "usage: arthur stopall",
};

export function jobCommands(home: () => string, jobs: () => JobRunner, emit: () => (name: string, data: unknown) => void, stuck: () => () => string[]): Command[] {
	const steered = (id: string, text: string, via: "steer" | "continue") => emit()("job-steered", { id, kind: field(home(), id)("kind"), text, via });
	const steer = (query: string, text: string) => {
		const id = findJob(home(), query);
		const line = `${id}: steer ${jobs().steer(id, text)} queued for after its next tool call`;
		return (steered(id, text, "steer"), line);
	};
	return [
		command("stop", 1, async ([id = ""]) => console.log(await jobs().stop(findJob(home(), id)))),
		command("steer", 2, ([id = "", text = ""]) => console.log(steer(id, text)), {
			about: "a correction a running job gets after its next tool call: /steer <id> <text>",
			reply: (text) => {
				const [, id, correction = ""] = /^(\S+)\s+(\S[\s\S]*)$/.exec(text.trim()) ?? [];
				return id === undefined ? "usage: /steer <id> <text>" : steer(id, correction);
			},
		}),
		command("continue", 2, async ([query = "", instruction = ""], { budget, decision, "ignore-restart": ignoreRestart }) => {
			if (decision !== undefined && Number(budget) !== 0) return usage("continue", "--decision goes with --budget 0");
			const id = findJob(home(), query);
			const failed = await jobs().continue(id, instruction, budget === undefined ? undefined : Number(budget), ignoreRestart !== undefined, Number(budget) === 0 ? (decision ?? "") : undefined);
			if (failed === undefined) return (steered(id, instruction, "continue"), console.log(`${id}: continued`));
			console.error(`${id}: failed: ${failed}`);
			return 1;
		}),
		{
			...command("jobs", 0, async (_, { state, follow }) => {
				if (follow === undefined) return console.log(jobs().list(state));
				if (state !== undefined) return usage("jobs", "--follow goes without --state");
				await followJob(home(), follow, (line) => console.log(line));
			}, { about: "jobs by state, one line each, with the short id; in a project's chat, its own", reply: (_, from) => [jobs().list(undefined, from.project), ...stuck()().map((line, index) => `${index === 0 ? "\nStuck:\n" : ""}- ${line}`)].join("\n") }),
			inJob: true,
		},
		command("prune", -1, async (ids, { all }) => {
			if (all === undefined && ids.length === 0) return usage("prune", "needs one or more ids, or --all for every finished job");
			if (all !== undefined && ids.length > 0) return usage("prune", "--all takes no ids");
			console.log((await jobs().prune(all === undefined ? ids : "all")).join("\n"));
		}),
		command("stopall", 0, async () => console.log(await jobs().stopAll()), { about: "stop every running job of every project", reply: () => jobs().stopAll() }),
	];
}

// `count` arguments (-1: any number), each one word or one quoted text; only `continue` takes `--budget`, `--decision` (with `--budget 0`, AR0355)
// and `--ignore-restart`, only `jobs` `--state` or `--follow`, only `prune` `--all`, a switch the run gets with the value "". An empty word is refused before the command acts.
type Run = (words: readonly string[], values: Partial<Record<string, string>>) => number | void | Promise<number | void>;
const FLAGS: Partial<Record<keyof typeof USAGE, Parameters<typeof parseFlags>[1]>> = {
	continue: { budget: (value, before) => (before === undefined ? amount(value, before) : "given twice"), decision: text },
	jobs: { state: (value, before) => text(value, before) ?? (STATES.some((state) => state === value) ? undefined : `needs one of ${STATES.join(", ")}, got ${value}`), follow: text },
};
const SWITCHES: Partial<Record<keyof typeof USAGE, readonly string[]>> = { prune: ["--all"], continue: ["--ignore-restart"] };
function command(name: keyof typeof USAGE, count: number, run: Run, phone?: Command["phone"]): Command {
	return {
		name,
		doc: new URL(`../docs/commands/${name}.md`, import.meta.url),
		...(phone === undefined ? {} : { phone }),
		async run({ args }) {
			const switches = SWITCHES[name] ?? [];
			const set = args.filter((arg) => switches.includes(arg));
			const parsed = parseFlags(args.filter((arg) => !switches.includes(arg)), FLAGS[name] ?? {});
			if (typeof parsed === "string") return usage(name, parsed);
			const { words, values } = parsed;
			if (count >= 0 && words.length !== count) return usage(name, `expected ${["no arguments", "the id", "the id and one quoted text"][count]}, got ${words.length} arguments`);
			if (words.includes("")) return usage(name, "an empty id or text");
			return run(words, { ...values, ...Object.fromEntries(set.map((arg) => [arg.slice(2), ""])) });
		},
	};
}

function usage(name: keyof typeof USAGE, problem: string): number {
	console.error(`arthur ${name}: ${problem}\n${USAGE[name]}`);
	return 2;
}
