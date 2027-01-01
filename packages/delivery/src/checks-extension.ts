import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { Host, JobRecord } from "@arthur/core/plugin";
import { FIX_SINCE, fullRound } from "./fix-diff.ts";
import { leftProcesses } from "./processes-extension.ts";
import { untested } from "./review-command.ts";

// Delivery's OMP extension (spec/roadmap.md, entry 53), which each job's agent loads with `-e` after the core's own
// (`host.jobs.registerExtension`): after each bash call it adds to the job's `checks`, `<home>/delivery/<job>/checks`, what a run
// of the project's own checks said, each line ending with the commit the call began on and `clean` only when the tree was the
// same clean one as the call began and as it ended, else `dirty` (AR0436). `arthur review-needed` reads it:
// docs/commands/review-needed.md, "The job's checks". A bash call that runs them gets a timeout of at least 1800 seconds (AR0569),
// or keeps 0, no deadline (AR0662): omp kills a call at its timeout, 300 seconds when it names none, and a killed check gives no result.
// A worker's run that ends before they passed on its clean committed tip goes on once with a reminder (AR0656), at omp's `session_stop`.

type Script = "check" | "test" | "mutate";
type ToolEvent = { readonly toolCallId?: unknown; readonly toolName?: unknown; readonly input?: { readonly command?: unknown; readonly timeout?: unknown }; readonly content?: unknown; readonly details?: { readonly async?: unknown }; readonly isError?: unknown };
type Continuation = { readonly continue: true; readonly additionalContext: string } | undefined;
type ExtensionApi = { on(event: "tool_call" | "tool_result" | "session_stop", handler: (event: ToolEvent, ctx: { readonly cwd: string }) => { readonly input: object } | Continuation): void };
type Tree = { readonly head: string; readonly files: string; readonly clean: boolean };

export default function checks(pi: ExtensionApi): void {
	const record = process.env.ARTHUR_JOB;
	if (record === undefined || record === "") return;
	// The job's record is `<home>/jobs/<id>`, and delivery's folder `<home>/delivery`.
	const file = join(dirname(dirname(record)), "delivery", basename(record), "checks");
	const field = (name: string) => (existsSync(join(record, name)) ? readFileSync(join(record, name), "utf8").trim() : "");
	// The tree each bash call that runs the checks began on, by its call's id, until its result. A handler that throws blocks
	// the call; none of these does. The input a `tool_call` handler returns is the one omp runs the call with.
	const began = new Map<unknown, Tree | undefined>();
	pi.on("tool_call", ({ toolName, toolCallId, input }, ctx) => {
		if (toolName !== "bash" || scripts(input?.command, ctx.cwd).length === 0) return;
		began.set(toolCallId, tree(ctx.cwd));
		return { input: { ...input, timeout: input?.timeout === 0 ? 0 : Math.max(typeof input?.timeout === "number" ? input.timeout : 0, 1800) } };
	});
	pi.on("tool_result", (event, ctx) => {
		const before = began.get(event.toolCallId);
		began.delete(event.toolCallId);
		const lines = event.toolName === "bash" ? ran(event, ctx.cwd) : [];
		const after = lines.length === 0 ? undefined : tree(ctx.cwd);
		if (after === undefined) return;
		// The same commit and the same untouched files: the tree the checks ran on is the one read as the call ended; mutate (AR0579) writes files and puts them back, so the same clean commit at both ends.
		const clean = (line: string) => before !== undefined && before.head === after.head && after.clean && (line.startsWith("mutate") ? before.clean : before.files === after.files);
		mkdirSync(dirname(file), { recursive: true });
		appendFileSync(file, lines.map((line) => `${line} ${(before ?? after).head} ${clean(line) ? "clean" : "dirty"}\n`).join(""));
	});
	// A worker whose run ends before its checks passed on its clean committed tip is told: `arthur review` refuses that tip
	// (AR0580), and the coordinator continued the worker by hand.
	const unchecked = (cwd: string) => {
		if (field("kind") !== "worker") return undefined;
		// `untested` (review-command.ts) reads only these of the host and the job; outside Git no package.json, so no checks due.
		const [host, job] = [{ folder: dirname(dirname(file)) } as Host, { id: basename(record), branch: field("branch"), machine: field("machine") || "local" } as JobRecord];
		const tip = git(cwd, "rev-parse", "HEAD").stdout.trim();
		const read = (...words: string[]) => git(cwd, ...words).stdout.trim();
		// After a `Recheck: fix` (AR0910) `mutate` is not due while the fix changes no code; the always-review list and the published pages are not known here.
		const since = FIX_SINCE.exec(field("continue"));
		const short = since !== null && fullRound(read, since[1] ?? "", tip) === undefined;
		const missing = untested(host, job, { git: read, commit: tip }, short);
		if (missing === undefined) return undefined;
		const ran = /ran on (\w+), not the tip/.exec(missing)?.[1];
		const moved = ran === undefined ? "" : ` Your checks ran on ${ran}, and your tip is now ${tip.slice(0, 7)}: any commit after them needs them run again.`;
		return `[Arthur] Before your run ends: Arthur starts no review yet: ${missing}.${moved} Commit your work, then run npm run check && npm test in one bash call${short ? "" : " and npm run mutate in another"}, on the committed tip; change nothing after them, name each mutant that survives, and end with your final message again, whole. A run that stopped with a Blocked: line ends again with it.`;
	};
	// The one answer to the run's end, as omp keeps only the first continuation its handlers give (AR0675): the reminders due, the checks'
	// then the processes' (processes-extension.ts), each given at most once per run, one omp process: its third end at the latest is its end.
	const given = { checks: false, processes: false };
	pi.on("session_stop", (_event, ctx) => {
		const due = [given.checks ? undefined : unchecked(ctx.cwd), given.processes ? undefined : leftProcesses(basename(record))];
		[given.checks, given.processes] = [given.checks || due[0] !== undefined, given.processes || due[1] !== undefined];
		const texts = due.filter((text) => text !== undefined);
		return texts.length === 0 ? undefined : { continue: true, additionalContext: texts.join("\n\n") };
	});
}

// Git in `cwd`, running no hook or fsmonitor the worktree's config names, nor reading a replacement (refs/replace): the job may
// have set them (AR0330, AR0384).
function git(cwd: string, ...words: string[]) {
	return spawnSync("git", ["--no-optional-locks", "--no-replace-objects", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-C", cwd, ...words], { encoding: "utf8" });
}

// The worktree's HEAD, each tracked file's inode, size and times (any write changes its ctime, so a file rewritten and put
// back, by Git or not, changes them) and `clean` when no tracked file differs from HEAD and none is one Git is told not to look
// at (`assume-unchanged`, `skip-worktree`: a tag other than `H` in `git ls-files -v`); an untracked file is on no branch. Outside Git, undefined.
function tree(cwd: string): Tree | undefined {
	const [head, status, tracked] = [git(cwd, "rev-parse", "HEAD"), git(cwd, "status", "--porcelain", "--untracked-files=no"), git(cwd, "ls-files", "-v", "-z")];
	if (head.status !== 0 || status.status !== 0 || tracked.status !== 0) return undefined;
	const entries = tracked.stdout.split("\0").filter(Boolean);
	const files = entries.map((entry) => {
		// A path gone or unreachable (its folder now a file, ENOTDIR, or unreadable): its error, as a handler must not throw.
		try {
			const stat = lstatSync(join(cwd, entry.slice(2)), { bigint: true });
			return `${stat.ino} ${stat.size} ${stat.mtimeNs} ${stat.ctimeNs}`;
		} catch (error) {
			return (error as NodeJS.ErrnoException).code ?? "unreadable";
		}
	});
	return { head: head.stdout.trim(), files: files.join("\n"), clean: status.stdout === "" && entries.every((entry) => entry.startsWith("H ")) };
}

// The lines of one bash call: `check pass|fail`, `test pass|fail <passed>/<total>` and `mutate pass|fail <run> run, <survived>
// survived, <not run> not run`, one per run `scripts` finds, in the command's order; a call the bash tool moved to the background
// (it returned before the checks did), none. Commands joined by `;`, `&&` or `|` give one exit status, so the output decides too:
// a check fails on a TypeScript error; a test takes pass or fail from node --test's last summary (`fail 0` passes), and from the
// exit status without one; mutate passes only on an exit status of 0 and a last summary with `0 survived`, its counts from it.
function ran(event: ToolEvent, cwd: string): string[] {
	if (event.details?.async !== undefined) return [];
	const runs = scripts(event.input?.command, cwd);
	const output = Array.isArray(event.content) ? event.content.map((part: { readonly text?: unknown }) => (typeof part?.text === "string" ? part.text : "")).join("\n") : "";
	const failed = event.isError === true;
	const count = (word: string) => Array.from(output.matchAll(new RegExp(`^\\S+ ${word} (\\d+)\\s*$`, "gm"))).at(-1)?.[1];
	const [tests, passed, failures] = [count("tests"), count("pass"), count("fail")];
	const [, run, survived, unrun = "0"] = Array.from(output.matchAll(/^mutate: (\d+) mutants, \d+ caught, (\d+) survived(?:; (\d+) not run)?/gm)).at(-1) ?? [];
	return runs.map((name) => {
		if (name === "check") return `check ${failed || /\berror TS\d+|^error:/m.test(output) ? "fail" : "pass"}`;
		if (name === "mutate") return `mutate ${!failed && survived === "0" ? "pass" : "fail"}${run ? ` ${run} run, ${survived} survived, ${unrun} not run` : ""}`;
		if (tests === undefined || passed === undefined || failures === undefined) return `test ${failed ? "fail" : "pass"}`;
		return `test ${failures === "0" ? "pass" : "fail"} ${passed}/${tests}`;
	});
}

// The runs of the `check`, `test` and `mutate` scripts the package.json in `worktree` declares that `command` names, in its
// order: after a separator and any `NAME=value` (AR0618), `npm test`, `npm t`, `npm run` or `bun run` of one (`bun test` runs
// none); a missing or broken package.json declares none.
function scripts(command: unknown, worktree: string): Script[] {
	if (typeof command !== "string") return [];
	let declared: readonly Script[];
	try {
		const { scripts } = JSON.parse(readFileSync(join(worktree, "package.json"), "utf8")) as { readonly scripts?: Readonly<Record<string, unknown>> };
		declared = (["check", "test", "mutate"] as const).filter((name) => typeof scripts?.[name] === "string");
	} catch {
		return [];
	}
	return Array.from(command.matchAll(/(?:^|[;&|(\n])\s*(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|[^\s"';&|()])*\s+)*(?:npm\s+t(?:est)?|(?:npm|bun)\s+run\s+(check|mutate|test))(?=$|[\s;&|)])/g), (match) => (match[1] ?? "test") as Script).filter((name) => declared.includes(name));
}
