import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, isAbsolute, join, normalize } from "node:path";
import type { Host } from "@arthur/core/plugin";
import type { StubAnswer } from "./eval-stub.ts";

// A scenario of `arthur eval` (spec/roadmap.md, entry 67): `<package>/evals/<name>/scenario.json` beside its `fixture/`, in
// each package the load runs, named `<package folder>/<name>`. Its turn is the text orchestration's inbox hands the coordinator
// for its event (`coordinator.turn`): a message of the owner's, a schedule entry due, a plugin's message, or a job's end. Docs:
// docs/commands/eval.md.

export type Expect = {
	readonly files: Readonly<Record<string, readonly string[]>>;
	readonly missing: readonly string[];
	readonly refs: Readonly<Record<string, "kept" | "moved">>;
	readonly calls: readonly (readonly Call[])[];
	readonly never: readonly string[];
	readonly reply: { readonly lines?: number; readonly match: readonly string[]; readonly never: readonly string[] };
	readonly tools: readonly string[];
};
// A call the stub's log must hold: `times`, when given, how many calls of the turn match it in all. `Expect.calls` holds them in
// groups: each call of a group comes after every call of the group before it, those of one group in any order.
export type Call = { readonly match: string; readonly times?: number };
// `hour`: the hour of the owner's day the turn is played at, 0 to 23; noon when left out, so no scenario hangs on when it runs.
// `context`: each plugin's lines of the coordinator's context by its name, none for a plugin left out. `agent`: the turn is a
// project agent's, not the coordinator's, and this path in the run's repository its own session folder.
export type Scenario = { readonly name: string; readonly folder: string; readonly turn: string; readonly hour: number; readonly context: Readonly<Record<string, string>>; readonly agent?: string; readonly timeoutSeconds: number; readonly stub: readonly StubAnswer[]; readonly expect: Expect };

export const TIMEOUT_SECONDS = 900;
const HOUR = 12;

// Every scenario folder of the packages `code` names, by name.
export function scenarios(code: readonly string[]): ReadonlyMap<string, string> {
	const found = code.flatMap((pkg) => {
		const evals = join(pkg, "evals");
		if (!existsSync(evals)) return [];
		return readdirSync(evals, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => [`${basename(pkg)}/${entry.name}`, join(evals, entry.name)] as const);
	});
	return new Map(found.sort(([a], [b]) => (a < b ? -1 : 1)));
}

type Json = Readonly<Record<string, unknown>>;
const object = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const words = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

// Throws what is wrong with `value` at `path`: a list of regexes, or a record of lists of them.
function patterns(value: unknown, path: string): readonly string[] {
	if (value === undefined) return [];
	if (!Array.isArray(value) || !value.every((each) => typeof each === "string")) throw new Error(`${path}: expected a list of regexes`);
	for (const each of value) new RegExp(each);
	return value;
}

// Throws what is wrong with `expect.calls`: a list of regexes, each alone or `{ match, times }`, or a list of such, a group.
function callList(value: unknown): Expect["calls"] {
	if (value === undefined) return [];
	const shape = "expect.calls: expected a list of regexes, { match, times }, or lists of these, each in any order";
	if (!Array.isArray(value)) throw new Error(shape);
	const one = (each: unknown, path: string): Call => {
		if (typeof each === "string") {
			new RegExp(each);
			return { match: each };
		}
		if (!object(each) || typeof each.match !== "string") throw new Error(shape);
		new RegExp(each.match);
		if (!Number.isInteger(each.times) || (each.times as number) < 1) throw new Error(`${path}.times: expected a whole number, 1 or more`);
		return { match: each.match, times: each.times as number };
	};
	return value.map((each: unknown, index) => {
		const path = `expect.calls[${index}]`;
		return Array.isArray(each) && each.length > 0 ? each.map((inner, at) => one(inner, `${path}[${at}]`)) : [one(each, path)];
	});
}

// The scenario in `folder`, checked, its turn built; or why it cannot run, which fails it alone.
export async function readScenario(host: Host, name: string, folder: string): Promise<Scenario | string> {
	const file = join(folder, "scenario.json");
	try {
		if (!existsSync(join(folder, "fixture")) || !statSync(join(folder, "fixture")).isDirectory()) return `no fixture: ${join(folder, "fixture")} is not a folder`;
		const json: unknown = JSON.parse(readFileSync(file, "utf8"));
		if (!object(json)) throw new Error("expected an object");
		const { turn, hour = HOUR, context = {}, agent, timeoutSeconds = TIMEOUT_SECONDS, stub = [], expect = {} } = json;
		if (!Number.isInteger(hour) || (hour as number) < 0 || (hour as number) > 23) throw new Error("hour: expected a whole hour, 0 to 23");
		if (!object(context) || !Object.values(context).every((text) => typeof text === "string")) throw new Error("context: expected { <plugin>: <text> }");
		if (agent !== undefined && (!words(agent) || isAbsolute(agent) || /^\.\.?(\/|$)/.test(normalize(agent)))) throw new Error("agent: expected a path inside the repository, the project agent's session folder");
		if (!Number.isInteger(timeoutSeconds) || (timeoutSeconds as number) < 1) throw new Error("timeoutSeconds: expected a whole number of seconds, 1 or more");
		if (!Array.isArray(stub) || !stub.every((answer) => object(answer) && typeof answer.match === "string")) throw new Error("stub: expected a list of { match, output?, exit?, files?, commits? }");
		for (const [index, answer] of (stub as Json[]).entries()) {
			new RegExp(answer.match as string);
			if (answer.output !== undefined && typeof answer.output !== "string") throw new Error(`stub[${index}].output: expected text`);
			if (answer.exit !== undefined && !(Number.isInteger(answer.exit) && (answer.exit as number) >= 0 && (answer.exit as number) <= 255)) throw new Error(`stub[${index}].exit: expected 0 to 255`);
			if (answer.files !== undefined && !(object(answer.files) && Object.values(answer.files).every((text) => typeof text === "string"))) throw new Error(`stub[${index}].files: expected { <path>: <text> }`);
			if (answer.commits !== undefined && (answer.commits !== true || answer.output !== undefined || answer.exit !== undefined)) throw new Error(`stub[${index}].commits: expected true, without output or exit`);
		}
		if (!object(expect)) throw new Error("expect: expected { files?, missing?, refs?, calls?, never?, reply?, tools? }");
		const files = expect.files ?? {};
		if (!object(files)) throw new Error("expect.files: expected { <path>: [<regex>...] }");
		const refs = expect.refs ?? {};
		if (!object(refs) || !Object.values(refs).every((value) => value === "kept" || value === "moved")) throw new Error('expect.refs: expected { <ref>: "kept" | "moved" }');
		const missing = expect.missing ?? [];
		if (!Array.isArray(missing) || !missing.every(words)) throw new Error("expect.missing: expected a list of paths");
		const reply = expect.reply ?? {};
		if (!object(reply) || (reply.lines !== undefined && !(Number.isInteger(reply.lines) && (reply.lines as number) >= 1))) throw new Error("expect.reply: expected { lines?: 1 or more, match?, never? }");
		return {
			...{ name, folder, turn: await turnText(host, folder, turn), hour: hour as number, context: context as Record<string, string>, agent: agent as string | undefined, timeoutSeconds: timeoutSeconds as number, stub: stub as StubAnswer[] },
			expect: {
				...{ files: Object.fromEntries(Object.entries(files).map(([path, list]) => [path, patterns(list, `expect.files.${path}`)])), missing },
				...{ refs: refs as Expect["refs"], calls: callList(expect.calls), never: patterns(expect.never, "expect.never"), tools: patterns(expect.tools, "expect.tools") },
				reply: { ...(reply.lines === undefined ? {} : { lines: reply.lines as number }), match: patterns(reply.match, "expect.reply.match"), never: patterns(reply.never, "expect.reply.never") },
			},
		};
	} catch (error) {
		return `${file}: ${(error as Error).message}`;
	}
}

// The turn as the inbox hands it over, asked of orchestration (`coordinator.turn`): `{ message, channel? }` the owner's, a
// `message-received`; `{ scheduled, message, procedure? }` a schedule entry due, a `coordinator-message` as the schedule plugin
// words it (`schedule.message`), `procedure` a file beside the scenario; `{ arthur, plugin }` a plugin's `coordinator-message`,
// as that plugin words it; `{ ended, result? }` a job's end, a `job-ended` with its final message, of the main project unless
// it names one, and with the `records` it names for the plugins, which have none of a job in no home.
async function turnText(host: Host, folder: string, turn: unknown): Promise<string> {
	if (!object(turn)) throw new Error("turn: expected { message, channel? }, { scheduled, message, procedure? }, { arthur, plugin } or { ended, result? }");
	if (turn.ended !== undefined) {
		const job = turn.ended;
		if (!object(job) || !words(job.id) || !words(job.kind) || (job.state !== "ended" && job.state !== "blocked") || (job.records !== undefined && !object(job.records)))
			throw new Error('turn.ended: expected { id, kind, state: "ended" | "blocked", reason?, project?, records?: { <plugin>: <its record> } }');
		return host.call<Promise<string>>("coordinator.turn", "job-ended", { project: host.board.projects()[0]?.name, ...job }, turn.result);
	}
	if (turn.arthur !== undefined) {
		if (!words(turn.arthur)) throw new Error("turn.arthur: expected a plugin's message, as text");
		if (!words(turn.plugin)) throw new Error("turn.plugin: expected the name of the plugin that emits turn.arthur");
		return host.call<Promise<string>>("coordinator.turn", "coordinator-message", { text: turn.arthur }, turn.plugin);
	}
	if (!words(turn.message)) throw new Error("turn.message: expected text");
	if (turn.scheduled === undefined) {
		const parts = [{ kind: "text", text: turn.message, mime: "text/plain" }];
		return host.call<Promise<string>>("coordinator.turn", "message-received", { channel: words(turn.channel) ? turn.channel : "telegram", parts });
	}
	if (turn.procedure !== undefined && !words(turn.procedure)) throw new Error("turn.procedure: expected a file's path beside the scenario");
	const procedure = turn.procedure === undefined ? undefined : readFileSync(join(folder, turn.procedure as string), "utf8");
	return host.call<Promise<string>>("coordinator.turn", "coordinator-message", { text: host.call<string>("schedule.message", turn.scheduled, turn.message, procedure) }, "schedule");
}
