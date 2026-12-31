import { appendFileSync, existsSync, linkSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { pathToFileURL } from "node:url";

// The fake agent's player (spec/roadmap.md, entries 11, 14, 23, 24 and 35), started by the `omp` script `fakeAgent` writes, as `node fake-agent.ts
// <run.json> <omp's arguments>`: it loads each `-e` extension as omp does (one may read the job's record) and calls its `session_start` handlers, only
// then notes the start in `starts.jsonl` beside the run, plays the run, printing each event in the shape `omp --mode json` prints it, asking the
// extensions' `tool_call` handlers before each tool call (a block fails the call with its reason, as omp does), calling their `tool_result` handlers
// after it, noting each message they send (`sendUserMessage`) in `messages.jsonl` beside the run with the step it came in, the system prompt of each
// turn and the messages `before_agent_start` returned for it in `system.jsonl`, what their `context` handlers make of the conversation before each
// `message` step in `context.jsonl`, and each `agent_end` in `ends.jsonl`, and exits with the run's code. It keeps the conversation as omp's session
// entries in `session.jsonl`, which `--continue` goes on from and a start without it begins anew. A handler's `ctx` has a UI (`hasUI`) unless omp runs
// with `--mode`; `ui` calls are noted in `ui.jsonl`; it is idle outside a turn (`prompt` to `end`). A `-p` run's start asks `before_agent_start` too.

// A scripted run of the fake agent: its `steps`, played in order, then its `exitCode` (default 0); its extensions' first `failSends` messages throw,
// the next `dropSends` sent while idle are lost with no turn (omp's prompt failing after it returned), and `ctx.compact` throws `compactError`; with
// `clock`, a file, `Date.now()` in the agent and its extensions answers the time in ms it holds while it exists, so a test moves time. A step: `tool`,
// a tool call, omp's start and end events of it, `output` the tool's text and `failed` its error flag. `message`: an assistant message that ends a
// turn, with its `cost` in USD, its `usage` in tokens and its `model` (default `fake`, provider `anthropic`); `stopReason` `stop` (the default) ends the
// run, `toolUse` comes before a tool call, `error` or `aborted` a failed one, with omp's `error` text. `prompt`: a turn starts (`agent_start`) once an
// extension sent a message while idle, busy `compactMs` by `Date.now()` first (omp's compaction before it), after its `before_agent_start` handlers;
// `cancelled`: omp prepares the turn and drops it, its handlers' answers lost and its messages waiting for the next `prompt`; `compacts`: omp's compaction
// after those handlers, before the turn's messages. `compaction`: a compaction, noted in the conversation; with `clear`, omp's `/clear`. `end`: it ends
// (`agent_end`) unless a `session_stop` handler continues it (8 in a row at most) or, with `continues`, says it goes on and starts none (omp's
// compaction after it). `stdout`/`stderr`: one line. `waitFor`: until the file exists. `signal`: kills itself with it.
export type AgentStep =
	| { readonly tool: string; readonly args?: Readonly<Record<string, unknown>>; readonly output?: string; readonly failed?: boolean }
	| { readonly message: string; readonly cost?: number; readonly usage?: { readonly [key in "input" | "output" | "cacheRead" | "cacheWrite"]?: number }; readonly model?: string; readonly stopReason?: "stop" | "toolUse" | "error" | "aborted"; readonly error?: string }
	| { readonly prompt: true; readonly compactMs?: number; readonly cancelled?: true; readonly compacts?: true }
	| { readonly compaction: true; readonly clear?: true }
	| { readonly end: true; readonly continues?: true }
	| { readonly stdout: string }
	| { readonly stderr: string }
	| { readonly waitFor: string }
	| { readonly signal: NodeJS.Signals };

export type AgentRun = { readonly steps: readonly AgentStep[]; readonly exitCode?: number; readonly failSends?: number; readonly dropSends?: number; readonly compactError?: string; readonly clock?: string };

const [file = "", ...args] = process.argv.slice(2);
const run = JSON.parse(readFileSync(file, "utf8")) as AgentRun;
// With `clock`, `Date.now()` here and in the extensions answers the time in ms that file holds, while it exists.
const [clock, realNow] = [run.clock, Date.now];
if (clock !== undefined) Date.now = () => (existsSync(clock) ? Number(readFileSync(clock, "utf8")) : realNow());
// A file a test reads while the agent runs is never seen empty: it is made whole with its first line, by a link.
const note = (name: string, entry: object) => {
	const [path, line, whole] = [join(dirname(file), name), `${JSON.stringify(entry)}\n`, join(dirname(file), `.${name}.${process.pid}`)];
	if (existsSync(path)) return appendFileSync(path, line);
	writeFileSync(whole, line);
	try {
		linkSync(whole, path);
	} catch {
		appendFileSync(path, line); // another start of this agent made it first
	}
	rmSync(whole);
};

// The step being played; whether no turn runs; the sends still to throw and to drop; the messages sent while idle, for the next
// `prompt`; the turns' messages.
let [at, idle, failures, drops, continued] = [-1, true, run.failSends ?? 0, run.dropSends ?? 0, 0];
const prompts: string[] = [];
type Entry = { readonly type: string; readonly message?: object };
const session = join(dirname(file), "session.jsonl");
if (!args.includes("--continue")) rmSync(session, { force: true });
const entries: Entry[] = existsSync(session) ? readFileSync(session, "utf8").trim().split("\n").map((line) => JSON.parse(line) as Entry) : [];
const keep = (entry: Entry) => {
	entries.push(entry);
	appendFileSync(session, `${JSON.stringify(entry)}\n`);
};
const say = (message: object) => keep({ type: "message", message });
// The conversation the model is sent: since the last compaction, after its summary, or since the last `/clear`.
const conversation = (): object[] => {
	const from = entries.findLastIndex((entry) => entry.type === "compaction" || entry.type === "reset_boundary");
	const summary = entries[from]?.type === "compaction" ? [{ role: "compactionSummary" }] : [];
	return [...summary, ...entries.slice(from + 1).map((entry) => entry.message ?? { role: "custom", ...entry })];
};
const user = (text: string) => ({ role: "user", content: [{ type: "text", text }] });
const BASE = "The fake agent's own system prompt.";
const handlers: { readonly event: string; readonly handler: (...args: unknown[]) => unknown }[] = [];
const pi = {
	on: (event: string, handler: (...args: unknown[]) => unknown) => void handlers.push({ event, handler }),
	sendUserMessage(content: string, options: unknown) {
		if (failures-- > 0) throw new Error("fake agent: sendUserMessage failed");
		if (idle && drops-- > 0) return;
		note("messages.jsonl", { content, options, step: at });
		if (idle) prompts.push(content);
		else say(user(content));
	},
};
const ui = (method: string) => (...values: unknown[]) => note("ui.jsonl", { method, args: values });
const ctx = {
	hasUI: !args.includes("--mode"),
	cwd: process.cwd(),
	isIdle: () => idle,
	sessionManager: { getBranch: () => [...entries] },
	// A message sent while idle that no `prompt` took yet, as omp's queue holds it.
	hasPendingMessages: () => prompts.length > 0,
	// As omp's `/compact`: noted in `compactions.jsonl` with its instructions and the step, or throwing the run's `compactError`.
	compact: async (instructions?: unknown) => {
		if (run.compactError !== undefined) throw new Error(run.compactError);
		note("compactions.jsonl", { instructions: instructions ?? null, step: at });
	},
	ui: { setStatus: ui("setStatus"), notify: ui("notify") },
	// As omp's: unref'd, and a throw is logged, not fatal.
	setInterval: (fn: () => unknown, ms: number) => setInterval(() => Promise.try(fn).catch((error) => console.error(error)), ms).unref(),
};
const ask = async (type: string, data: object) => {
	const answers: unknown[] = [];
	for (const { event, handler } of handlers) if (event === type) answers.push(await handler({ type, ...data }, ctx));
	return answers;
};
for (const [index, arg] of args.entries()) {
	if (arg !== "-e") continue;
	// The path is the wrapper's argument, known only when the fake runs.
	const extension = (await import(pathToFileURL(args[index + 1] ?? "").href)) as { default: (api: typeof pi) => void };
	extension.default(pi);
}
await ask("session_start", {});
for (const answer of args.includes("-p") ? await ask("before_agent_start", { prompt: args.at(-1), systemPrompt: [BASE] }) : []) {
	const { message } = (answer ?? {}) as { readonly message?: object };
	if (message !== undefined) (note("system.jsonl", { messages: [message], step: at }), keep({ type: "custom_message", ...message }));
}
note("starts.jsonl", { pid: process.pid, cwd: process.cwd(), args });

// Resolves once the line is handed to the pipe, so a signal that follows never cuts it.
const print = (stream: NodeJS.WriteStream, line: string) => {
	const { promise, resolve } = Promise.withResolvers<void>();
	stream.write(`${line}\n`, () => resolve());
	return promise;
};
const event = (data: object) => print(process.stdout, JSON.stringify(data));

for (const [index, step] of run.steps.entries()) {
	at = index;
	if ("tool" in step) {
		const toolCallId = `toolu_fake_${index}`;
		const given = step.args ?? {};
		await event({ type: "tool_execution_start", toolCallId, toolName: step.tool, args: given });
		const verdicts = (await ask("tool_call", { toolCallId, toolName: step.tool, input: given })) as ({ block?: boolean; reason?: string; input?: object } | undefined)[];
		const verdict = verdicts.find((each) => each?.block);
		// As omp: the last handler that answers, when its answer has an `input`, revises what the tool runs with.
		const input = verdicts.findLast(Boolean)?.input ?? given;
		const blocked = verdict === undefined ? undefined : verdict.reason || "Tool execution was blocked by an extension";
		const isError = blocked !== undefined || (step.failed ?? false);
		const result = { content: [{ type: "text", text: blocked ?? step.output ?? "" }], details: {} };
		say({ role: "toolResult", toolCallId, toolName: step.tool, ...result, isError });
		// Inside the tool's execution, as omp runs it, before the end event.
		await ask("tool_result", { toolCallId, toolName: step.tool, input, ...result, isError });
		await event({ type: "tool_execution_end", toolCallId, toolName: step.tool, result, isError });
	} else if ("message" in step) {
		const [cost, { input = 0, output = 0, cacheRead = 0, cacheWrite = 0 } = {}] = [step.cost ?? 0, step.usage];
		const usage = { input, output, cacheRead, cacheWrite, totalTokens: input + output + cacheRead + cacheWrite, cost: { input: 0, output: cost, cacheRead: 0, cacheWrite: 0, total: cost } };
		const message = {
			role: "assistant",
			content: [{ type: "text", text: step.message }],
			api: "anthropic-messages",
			provider: "anthropic",
			model: step.model ?? "fake",
			usage,
			stopReason: step.stopReason ?? "stop",
			timestamp: Date.now(),
			...(step.error === undefined ? {} : { errorMessage: step.error }),
		};
		// As omp: each `context` handler gets what the one before made of the conversation.
		if (handlers.some((handler) => handler.event === "context")) {
			let sent = conversation();
			for (const { event, handler } of handlers) if (event === "context") sent = ((await handler({ type: event, messages: sent }, ctx)) as { messages?: object[] } | undefined)?.messages ?? sent;
			note("context.jsonl", { messages: sent, step: index });
		}
		say(message);
		await event({ type: "turn_start" });
		await event({ type: "message_end", message });
	} else if ("prompt" in step) {
		while (prompts.length === 0) await sleep(10);
		idle = false;
		for (const until = Date.now() + (step.compactMs ?? 0); Date.now() < until; ) await sleep(10);
		// As omp: the extensions' `before_agent_start` handlers first, the last system prompt one returns going to the model.
		const turn = prompts.splice(0);
		type Answer = { systemPrompt?: string[]; message?: object } | undefined;
		const answers = (await ask("before_agent_start", { prompt: turn.join("\n\n"), systemPrompt: [BASE] })) as Answer[];
		if (step.cancelled) {
			prompts.unshift(...turn);
			idle = true;
			continue;
		}
		const added = answers.flatMap((answer) => (answer?.message === undefined ? [] : [answer.message]));
		note("system.jsonl", { systemPrompt: answers.findLast((answer) => answer?.systemPrompt !== undefined)?.systemPrompt ?? [BASE], messages: added, step: index });
		if (step.compacts) keep({ type: "compaction" });
		for (const text of turn) say(user(text));
		for (const message of added) keep({ type: "custom_message", ...message });
		await ask("agent_start", {});
	} else if ("compaction" in step) {
		keep({ type: step.clear ? "reset_boundary" : "compaction" });
	} else if ("end" in step) {
		// As omp's main session: its `session_stop` handlers first; a continuation, at most 8 in a row, goes on with the next steps.
		const answers = (await ask("session_stop", { messages: conversation(), stop_hook_active: continued > 0 })) as ({ continue?: boolean; additionalContext?: string } | undefined)[];
		const more = continued < 8 ? answers.find((answer) => answer?.continue === true && typeof answer.additionalContext === "string" && answer.additionalContext !== "") : undefined;
		continued = more === undefined ? 0 : continued + 1;
		if (more !== undefined) {
			note("messages.jsonl", { content: more.additionalContext, options: { continue: true }, step: index });
			say(user(more.additionalContext ?? ""));
		} else idle = true;
		const goesOn = more !== undefined || step.continues === true;
		await ask("agent_end", { messages: conversation(), willContinue: goesOn ? true : undefined });
		note("ends.jsonl", { willContinue: goesOn, step: index });
	} else if ("stdout" in step) await print(process.stdout, step.stdout);
	else if ("stderr" in step) await print(process.stderr, step.stderr);
	// Waits for the test; a test whose folder is gone, as after its process exited, never comes.
	else if ("waitFor" in step) while (!existsSync(step.waitFor) && existsSync(dirname(step.waitFor))) await sleep(10);
	else process.kill(process.pid, step.signal);
}
process.exitCode = run.exitCode ?? 0;
