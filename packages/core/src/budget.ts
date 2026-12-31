import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { commandIndex } from "./command-index.ts";
import { reached } from "./job-limits.ts";
import { literal } from "./shell-escapes.ts";
import { shellCommands } from "./shell-words.ts";

// The budget extension the wrapper loads into every job with `-e`, for a worker with a budget only: it says the budget as a run starts, says once
// to commit from 75% of it on, and from 90% on refuses one tool call while tracked files are uncommitted: docs/commands/spawn.md, "Limits".

type Message = { readonly customType: "arthur-budget"; readonly content: string; readonly display: false; readonly attribution: "agent" };
type Call = { readonly toolName: string; readonly input: Readonly<Record<string, unknown>> };
type Answer = { readonly message: Message } | { readonly block: true; readonly reason: string } | undefined;
type ExtensionApi = { on(event: "before_agent_start" | "tool_result" | "tool_call", handler: (event: Call, ctx: { readonly cwd: string }) => Answer): void; sendUserMessage(content: string, options: { readonly deliverAs: "aside"; readonly attribution: "agent" }): void };

const usd = (amount: number) => `$${amount.toFixed(2)}`;

export default function budget(pi: ExtensionApi): void {
	const record = process.env.ARTHUR_JOB;
	if (!record) return;
	// A file that is not there reads as empty, so as no budget or no cost: a handler that throws would block the call.
	const read = (name: string): string => {
		try {
			return readFileSync(join(record, name), "utf8");
		} catch {
			return "";
		}
	};
	const [total, spent] = [Number(read("budget")), () => Number(read("cost"))];
	if (read("kind") !== "worker" || !(total > 0)) return;
	let started = false; // omp asks `before_agent_start` again for each steer.
	let told = reached(spent(), total * 0.75); // A run that starts past 75% has what is left from its first message.
	let refused = false;
	pi.on("before_agent_start", () => {
		if (started) return undefined;
		started = true;
		const cost = spent();
		const content = `[Arthur] The budget of this job, all its runs together, is ${usd(total)}: ${usd(cost)} is spent, ${usd(total - cost)} is left. 9 in 10 such tickets finish within it. Use what the work needs; commit as you go.`;
		return { message: { customType: "arthur-budget", content, display: false, attribution: "agent" } };
	});
	pi.on("tool_result", () => {
		const cost = spent();
		if (told || !reached(cost, total * 0.75)) return undefined;
		told = true;
		return void pi.sendUserMessage(`[Arthur] ${usd(cost)} of this job's budget of ${usd(total)} is spent. Commit now, then go on.`, { deliverAs: "aside", attribution: "agent" });
	});
	pi.on("tool_call", ({ toolName, input }, ctx) => {
		const cost = spent();
		if (refused || !reached(cost, total * 0.9) || (toolName === "bash" && onlyGit(String(input.command))) || !uncommitted(ctx.cwd)) return undefined;
		refused = true;
		return { block: true, reason: `arthur: refused: ${usd(cost)} of this job's budget of ${usd(total)} is spent, and tracked files have changes that are not committed; at the budget the run stops. Commit them now (git add, git commit), then make this call again: it is refused only this once` };
	});
}

// Whether a bash call runs `git` and beside it only `cd` and `cat`, as a commit does whose message is a heredoc.
function onlyGit(command: string): boolean {
	const verbs = shellCommands(command).flatMap((item) => (typeof item === "string" ? [] : [literal(item.words[commandIndex(item.words)[0]] ?? "")]));
	return verbs.includes("git") && verbs.every((verb) => ["git", "cd", "cat"].includes(verb));
}

// Whether Git sees a change in a tracked file, staged or not, running no fsmonitor the job's config names (AR0330); outside Git, none.
function uncommitted(cwd: string): boolean {
	return Boolean(spawnSync("git", ["--no-optional-locks", "-c", "core.fsmonitor=", "-C", cwd, "status", "--porcelain", "--untracked-files=no"], { encoding: "utf8" }).stdout);
}
