import { execFileSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import type { Host } from "@arthur/core/plugin";
import { REPLAYS, type Replay } from "./replay-set.ts";

// `arthur review-replay [<commit>...] [--thinking <level>]` (AR0909): commits whose review is known (replay-set.ts), judged again by
// today's reviewer as the read-only kind `review-replay`, one after another, each scored against the known verdict and finding.
// Delivery acts on its own kind `review` alone, so a replay moves, files, hands back and merges nothing. docs/commands/review-replay.md.

const KIND = "review-replay";
type Part = { readonly type?: string; readonly id?: string; readonly arguments?: unknown; readonly text?: string };
type Entry = { readonly message?: { readonly role?: string; readonly toolCallId?: string; readonly content?: string | readonly Part[] } } | null;

// No hook or fsmonitor the repository's config names runs, nor a replacement (refs/replace): a program a job runs may have set them.
const SAFE = ["--no-replace-objects", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false"];
const git = (cwd: string, ...args: string[]) => execFileSync("git", [...SAFE, "-C", cwd, ...args], { encoding: "utf8", stdio: "pipe" }).trim();

function placeOf(host: Host, ticket: string): { readonly project: string; readonly root: string; readonly folder: string } {
	const found = host.board.get(ticket);
	if (found === undefined) throw new Error(`${ticket} is not on the board; the replays are of Arthur's own repository`);
	return { project: found.project, root: host.board.projects().find((each) => each.name === found.project)!.path, folder: dirname(found.path) };
}

// The task as `arthur review` words it, without the branch, whose name leads to the old jobs, and the worker's message, which is not kept.
function taskOf(host: Host, { ticket, commit, main }: Replay): string {
	const { root, folder } = placeOf(host, ticket);
	const range = `${git(root, "merge-base", main, commit)}..${commit}`;
	return [
		`Ticket: ${folder}/ticket.md\nCommit: ${commit}`,
		`Review the commit ${commit}: your worktree is a detached checkout of it. The range to judge is ${range}: \`git diff --text --no-ext-diff --no-textconv ${range}\` and \`git log --oneline ${range}\`. Read the ticket as main holds it: \`git show ${main}:${folder}/ticket.md\`.`,
		"## The worker's final message\n\nNot available: that it is missing, or does not explain or name something, is no finding.",
	].join("\n\n");
}

// "" for a run that counts, else why it does not: a result in its transcript, omp's session in the job's record, shows how `ticket` was judged.
function spoiled(host: Host, ticket: string, id: string): string {
	const read = (cwd: string, pattern: string) => globSync(pattern, { cwd }).map((name) => readFileSync(join(cwd, name), "utf8"));
	const sessions = read(join(dirname(host.folder), "jobs", id, "session"), "*.jsonl");
	if (sessions.length === 0) return "; does not count: it left no transcript to check";
	const { root, folder } = placeOf(host, ticket);
	// Every replay is of a first review, so each is a later one. What no other ticket's file holds: the title, the job and commit, a long line's start.
	const lines = read(join(root, folder), "{review-*,outcome}.md").flatMap((text) => text.match(/^(.{80,200}|# .+|- (Job|Commit .+): .+)/gm) ?? []);
	// The verdict in a commit's subject, or after the ticket's folder and the file's name (no `git log --stat`'s `.../`), before another ticket's folder.
	const same = "((?!\\b[A-Z]+\\d{4,}-)[^])*?";
	const filed = new RegExp(`${ticket}(: review |-${same}(?<![-\\w]|\\.{3}/)(review-\\d+|outcome)\\.md${same}\\b)(PASS|FAIL)\\b`);
	const calls = new Map<string | undefined, string>();
	for (const line of sessions.flatMap((text) => text.split("\n"))) {
		let entry: Entry = null;
		// The last line of a run that was killed may be cut.
		try { entry = JSON.parse(line); } catch {}
		const { role, toolCallId, content } = entry?.message ?? {};
		const parts = typeof content === "object" ? content : [];
		for (const part of parts) if (part.type === "toolCall") calls.set(part.id, JSON.stringify(part.arguments));
		if (role !== "toolResult") continue;
		const [call = "", text] = [calls.get(toolCallId), parts.map((part) => part.text).join("\n")];
		// Or a call on the ticket whose result names no file: it names the file itself, or prints the verdict alone on a line.
		const shown = /review-?[\d*?[]|outcome/.test(call) ? /\b(PASS|FAIL)\b/ : /^[\W\d]{0,16}(Verdict: )?(PASS|FAIL)$/m;
		const seen = (call.includes(ticket) && shown.test(text)) || filed.test(`${call.replaceAll(/PASS|FAIL/g, "")}\n${text}`);
		if (!seen && !lines.some((each) => text.includes(each))) continue;
		return `; does not count: it opened how ${ticket} was judged: ${call.slice(0, 200)}`;
	}
	return "";
}

export function reviewReplay(host: Host, replays: readonly Replay[] = REPLAYS): void {
	const replayOf = (tickets: readonly string[]) => replays.find(({ ticket }) => tickets[0]?.includes(`/${ticket}-`));

	// The line of the ended replay `id`; undefined when `id` is no replay.
	function score(id: unknown): string | undefined {
		const job = host.jobs.list().find((each) => each.id === id && each.kind === KIND);
		const replay = replayOf(job?.tickets ?? []);
		if (job === undefined || replay === undefined) return undefined;
		const { ticket, commit, expected, finding, words } = replay;
		const message = host.jobs.result(job.id).trimEnd();
		const given = job.reason === "finished" ? message.split("\n").at(-1)?.trim() : `no verdict (${job.state}: ${job.reason})`;
		// A finding among the notes blocks no merge, so it is not named there.
		const named = words.every((word) => word.test(message.split(/^\W*Notes\W*$/m)[0]!));
		const [known, found] = finding === undefined ? [expected, ""] : [`FAIL (${expected})`, `; known finding ${named ? "named" : "not named"}: ${finding}`];
		return `${ticket} ${commit.slice(0, 7)}: expected ${known}, got ${given}${found}; $${Number(job.cost).toFixed(4)}; ${job.id}${spoiled(host, ticket, job.id)}`;
	}

	async function run(args: readonly string[]): Promise<number> {
		let parsed: { readonly positionals: string[]; readonly values: { readonly thinking?: string } };
		try {
			parsed = parseArgs({ args: [...args], options: { thinking: { type: "string" } }, allowPositionals: true });
		} catch (error) {
			return (console.error(`${(error as Error).message}\nusage: arthur review-replay [<commit>...] [--thinking <level>]`), 2);
		}
		const { positionals: commits, values: { thinking } } = parsed;
		const unknown = commits.filter((commit) => commit.length < 7 || !replays.some((each) => each.commit.startsWith(commit)));
		const set = replays.map((each) => `${each.commit.slice(0, 7)} (${each.ticket})`).join(", ");
		if (unknown.length > 0) throw new Error(`no replay of ${unknown.join(", ")}; the commits, 7 digits or more of each: ${set}`);
		for (const replay of replays.filter((each) => commits.length === 0 || commits.some((commit) => each.commit.startsWith(commit)))) {
			// On this machine, where the transcript is.
			const job = await host.jobs.spawn({ task: taskOf(host, replay), kind: KIND, project: placeOf(host, replay.ticket).project, machine: "local", thinking });
			for (const warning of job.warnings) console.error(`warning: ${warning}`);
			console.error(`${replay.ticket}: started ${job.id}, model ${job.model ?? "the agent's own"}, thinking ${job.thinking ?? "the agent's own"}`);
			while (host.jobs.running().includes(job.id)) await sleep(250);
			console.log(score(job.id) ?? `${replay.ticket}: no result, the record of ${job.id} is gone`);
		}
		return 0;
	}

	// The core's budget, doubled once: a review's own grows with its diff, and a replay cut at its budget says nothing.
	host.jobs.registerKind({ name: KIND, readOnly: true, role: "reviewer", verdicts: ["PASS", "FAIL"], resumeOnBudget: true });
	host.jobs.beforeSpawn(({ kind, task, tickets }) => {
		const replay = replayOf(tickets);
		if (kind !== KIND || (replay !== undefined && taskOf(host, replay) === task)) return undefined;
		return "a replay's task is what arthur review-replay writes; start it with arthur review-replay <commit>";
	});
	// The prompt is built by now, from main's role and criteria: today's reviewer on the old commit.
	host.jobs.prepare(({ kind, tickets, worktree }) => void (kind === KIND && git(worktree, "checkout", "--quiet", "--detach", replayOf(tickets)!.commit)));
	// The end of a replay as its owner gets it: the result, also when the command was stopped, and that nothing follows from it.
	host.provide("coordinator.wake", ({ id }: { readonly id?: unknown }) => {
		const line = score(id);
		return line && `A replay of an old review: ${line}. File nothing, hand nothing back, merge nothing; arthur prune ${id} frees it.`;
	});
	host.commands.register({ name: KIND, doc: new URL("../docs/commands/review-replay.md", import.meta.url), run: ({ args }) => run(args) });
}
