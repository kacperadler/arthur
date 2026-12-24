import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { promisify } from "node:util";
import { type Context, contextMessage, type Sent } from "./context-message.ts";

// The coordinator's context (spec/roadmap.md, entry 25), the agent's side: an OMP extension the coordinator's `omp` loads with
// `-e`. Before each turn it runs the command `ARTHUR_ORCHESTRATION_CONTEXT` holds (a JSON list: node, the CLI, `coordinator`,
// `context`) with `--parts`: the part that stays goes to the system prompt, what changed since it was last sent into the
// conversation as a message; when that fails, the shipped role and why: docs/commands/coordinator.md, "The coordinator's context".

const TYPE = "arthur-context";
// `run`, this process's sends; `full`, a message holding the whole of what changes, else only what differs from `state`.
type Details = { readonly run?: string; readonly full: boolean; readonly state?: Sent };
type Message = { readonly customType: typeof TYPE; readonly content: string; readonly display: false; readonly attribution: "agent"; readonly details: Details };
type Entry = { readonly type: string; readonly customType?: string; readonly details?: Details };
type Conversation = { readonly role: string; readonly customType?: string; readonly details?: Details };
type Ui = { readonly hasUI: boolean; readonly sessionManager: { getBranch(): readonly Entry[] } };
type ExtensionApi = {
	on(event: "before_agent_start", handler: (event: { readonly systemPrompt: readonly string[] }, ctx: Ui) => Promise<{ systemPrompt: string[]; message?: Message } | undefined>): void;
	on(event: "context", handler: (event: { readonly messages: readonly Conversation[] }) => { messages: Conversation[] } | undefined): void;
};

const ROLE = new URL("../roles/coordinator.md", import.meta.url);
const TIMEOUT_MS = 60_000;

const custom = (content: string, details: Details): Message => ({ customType: TYPE, content, display: false, attribution: "agent", details });

// What the agent was last sent, read from its conversation, which holds only the messages of the turns omp accepted; undefined,
// so the whole goes again, when no whole one of this `run` is there since the last compaction or `/clear`.
function lastSent(branch: readonly Entry[], run: string): Sent | undefined {
	let state: Sent | undefined;
	for (const entry of branch.toReversed()) {
		if (entry.type === "compaction" || entry.type === "reset_boundary") return undefined;
		if (entry.type !== "custom_message" || entry.customType !== TYPE || entry.details?.run !== run) continue;
		state ??= entry.details.state;
		if (entry.details.full) return state;
	}
	return undefined;
}

export default function context(pi: ExtensionApi): void {
	const command = process.env.ARTHUR_ORCHESTRATION_CONTEXT ?? "";
	if (command === "") return;
	const [file = "", ...args] = JSON.parse(command) as string[];
	// New at each start, `--continue` too, and after a failed turn, so the next message holds the whole.
	let run: string = randomUUID();
	// The whole of what the last turn held, for a compaction after it.
	let whole: (Message & { readonly role: "custom"; readonly timestamp: number }) | undefined;
	pi.on("before_agent_start", async (event, ctx) => {
		// Not in a session without a UI: a `task` subagent is not the coordinator.
		if (!ctx.hasUI) return undefined;
		try {
			const { stdout } = await promisify(execFile)(file, [...args, "--parts"], { encoding: "utf8", timeout: TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024 });
			// The last line: a plugin may print before it.
			const { system, parts } = JSON.parse(stdout.trim().split("\n").at(-1) ?? "") as Context;
			const next = contextMessage(parts, lastSent(ctx.sessionManager.getBranch(), run));
			whole = { role: "custom", ...custom(contextMessage(parts)?.content ?? "", { full: true }), timestamp: Date.now() };
			const systemPrompt = [...event.systemPrompt, system];
			return next === undefined ? { systemPrompt } : { systemPrompt, message: custom(next.content, { run, full: next.full, state: next.state }) };
		} catch (error) {
			run = randomUUID();
			const { stderr = "", message } = error as { stderr?: string; message: string };
			const failed = `## Context\n\nArthur could not build your context this turn (the board, the visions, the time): ${stderr.trim() || message}\n\nSay so in your reply.`;
			return { systemPrompt: [...event.systemPrompt, readFileSync(ROLE, "utf8").trim(), failed] };
		}
	});
	// omp may compact after `before_agent_start` built the turn's message (its compaction before a prompt), or between two calls
	// of a turn: until a message holding the whole follows the summary, each call gets it, after the last one of Arthur's there.
	pi.on("context", ({ messages }) => {
		const summary = messages.findLastIndex((each) => each.role === "compactionSummary");
		if (summary < 0 || whole === undefined || messages.slice(summary).some((each) => each.customType === TYPE && each.details?.full)) return undefined;
		const at = Math.max(summary, messages.findLastIndex((each) => each.customType === TYPE)) + 1;
		return { messages: messages.toSpliced(at, 0, whole) };
	});
}
