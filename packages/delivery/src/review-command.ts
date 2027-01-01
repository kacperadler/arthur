import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Command, Host, JobRecord } from "@arthur/core/plugin";
import { budgetLine, type BudgetScale, reviewBudget } from "./review-budget.ts";
import { shortCheck } from "./fix-diff.ts";
import { failsSincePass, LIMIT, noReview } from "./review-records.ts";

// `arthur review <worker job> [--round <n>] [--ignore-restart]` (spec/roadmap.md, entry 52): a review of a worker's branch at its tip, its task built
// here so it carries the ticket, the branch and the commit; refused at the limit with the procedure for the owner's choice, before
// the job's checks passed on the tip (AR0580), and on a tip review-needed answered `no review` for (AR0630). docs/commands/review.md.

const USAGE = "usage: arthur review <worker job> [--round <n>] [--ignore-restart]";
export const FEATURE = /(?:^|\/)(spec\/features\/[A-Z]+\d{4,}-[^/]+)\//;

export function reviewCommand(host: Host, procedure: URL, scale: BudgetScale): Command {
	return {
		name: "review",
		doc: new URL("../docs/commands/review.md", import.meta.url),
		async run({ args }) {
			const parsed = parse(args.filter((arg) => arg !== "--ignore-restart"));
			if (typeof parsed === "string") {
				console.error(`arthur review: ${parsed}\n${USAGE}`);
				return 2;
			}
			const job = worker(host, parsed.job);
			const at = branchOf(host, job);
			const answer = noReview(host, job.id, at.commit);
			if (answer !== undefined) throw new Error(`arthur review-needed answered "${answer}" for ${job.branch}'s tip: it merges without a review; no review starts`);
			const asked = reviewTask(host, job, parsed.round);
			const { budgetUsd, lines } = reviewBudget(asked, host.jobs.defaultBudgetUsd, scale);
			let started;
			try {
				// The tip goes to the review's machine with its base, so the review checks it out there wherever the worker ran.
				started = await host.jobs.spawn({ task: asked.task, kind: "review", project: job.project, fetch: asked.commit, budgetUsd, ignoreRestart: args.includes("--ignore-restart") });
			} catch (error) {
				console.error(`arthur review: ${error instanceof Error ? error.message : String(error)}`);
				if (parsed.round === undefined && failsSincePass(host, job.branch).length >= LIMIT) console.error(`\n${readFileSync(procedure, "utf8").trim()}`);
				return 1;
			}
			for (const warning of started.warnings) console.error(`warning: ${warning}`);
			if (started.modelWhy !== undefined) console.error(`model: ${started.modelWhy}`);
			// The budget it gave and why (AR0788): the record's, so a free model's 0 is told as it is.
			console.error(budgetLine(started.budgetUsd, lines));
			console.log(started.id);
			if (started.failed === undefined) return;
			console.error(`failed: ${started.failed}`);
			return 1;
		},
	};
}

// One job, by its id or the 8 hex digits that end it, and `--round` once, a whole number of 1 or more; `run` takes `--ignore-restart` out first (AR0801).
function parse(args: readonly string[]): { readonly job: string; readonly round?: number } | string {
	const words: string[] = [];
	let round: number | undefined;
	for (let at = 0; at < args.length; at++) {
		const arg = args[at] ?? "";
		if (arg !== "--round") {
			if (arg.startsWith("-")) return `unknown flag ${arg}`;
			words.push(arg);
			continue;
		}
		if (round !== undefined) return "--round given twice";
		const value = args[++at];
		if (value === undefined || !/^[1-9]\d*$/.test(value)) return `--round needs a whole number of 1 or more, got ${value ?? "nothing"}`;
		round = Number(value);
	}
	const [job] = words;
	if (job === undefined || words.length > 1) return words.length === 0 ? "no job" : `one job; got ${words.length}`;
	return { job, round };
}

// The ended worker job `name` names, by its id or the 8 hex digits that end it; `arthur review-needed` asks it too.
export function worker(host: Host, name: string): JobRecord {
	const job = host.jobs.list().find((each) => each.id === name || each.id.endsWith(`-${name}`));
	if (job === undefined) throw new Error(`no job ${name}; arthur jobs lists them`);
	if (job.kind !== "worker" || job.branch === "") throw new Error(`${job.id} is a ${job.kind} job; a review is of a worker's branch`);
	if (host.jobs.running().includes(job.id)) throw new Error(`${job.id} is in a run (${job.state}); review its branch once the run has ended`);
	return job;
}

// The review's task: its head, the lines the plugin and placement read (the one `Ticket:`, `Branch:`, `Commit:`, `Follows:` in a
// short check, `Round:` past the limit), then the range to judge, which starts at `base`, and the worker's final message, whose own
// `Ticket:` words are escaped so the core and placement read the review's ticket alone; the hand-back's next review is built the
// same way. Where `shortCheck` allows it (AR0910) the range is the fix of the last FAIL alone, and its findings come with it.
export function reviewTask(host: Host, job: JobRecord, round: number | undefined): { readonly task: string; readonly commit: string; readonly base: string; readonly git: (...args: string[]) => string } {
	const at = branchOf(host, job);
	const { folder, commit, head, git } = at;
	const { follows, why } = shortCheck(host, job, at);
	const gap = untested(host, job, at, follows !== undefined);
	if (gap !== undefined) throw new Error(gap);
	const base = follows?.commit ?? at.base;
	const range = `${base}..${commit}`;
	const quoted = (text: string) => text.trim().replaceAll(/\bTicket:/g, "Ticket\\:") || "None.";
	const where = `\`git diff --text --no-ext-diff --no-textconv ${range}\` and \`git log --oneline ${range}\`. Read the ticket as main holds it: \`git show ${head}:${folder}/ticket.md\`.`;
	const asked = follows === undefined
		? [`Review the branch ${job.branch} at ${commit}: your worktree is a detached checkout of that commit. The range to judge is ${range}: ${where}`, ...(why === undefined ? [] : [quoted(why)])]
		: [
				`Check the fix of a FAIL on the branch ${job.branch}, not the whole branch (your role, "A short check"): your worktree is a detached checkout of ${commit}. The branch before the fix, ${at.base}..${base}, is judged already. The range to judge is ${range}: ${where}`,
				`## The findings to check (review ${follows.id})\n\n${quoted(follows.findings ?? "")}`,
			];
	const task = [
		[`Ticket: ${folder}/ticket.md`, `Branch: ${job.branch}`, `Commit: ${commit}`, ...(follows === undefined ? [] : [`Follows: ${follows.follows ?? follows.id}`]), ...(round === undefined ? [] : [`Round: ${round}`])].join("\n"),
		...asked,
		`## The worker's final message (job ${job.id})\n\n${quoted(host.jobs.result(job.id))}`,
	].join("\n\n");
	return { task, commit, base, git };
}

// What a review and `arthur review-needed` judge of an ended worker: its one ticket's folder, its project's main checkout, its branch's tip
// there, HEAD, where the branch leaves HEAD, Git there, and how the tip conflicts with HEAD; refused for a branch that adds nothing to HEAD.
export function branchOf(host: Host, job: JobRecord): { readonly folder: string; readonly root: string; readonly commit: string; readonly head: string; readonly base: string; readonly git: (...args: string[]) => string; readonly conflicts: string | undefined } {
	const folders = [...new Set(job.tickets.flatMap((path) => FEATURE.exec(path)?.[1] ?? []))];
	const [folder] = folders;
	if (folder === undefined || folders.length > 1) throw new Error(`${job.id}'s task names ${folders.length === 0 ? "no ticket" : `${folders.length} tickets (${folders.join(", ")})`}; a review is of one ticket's branch`);
	const root = host.board.projects().find((project) => project.name === job.project)?.path;
	if (root === undefined) throw new Error(`${job.id}'s project ${job.project} is not in the project list`);
	// No hook or fsmonitor the main checkout's config names runs, nor a replacement (refs/replace): a program a job runs may have set them (AR0330, AR0384).
	// The output whole: cut at Node's default of 1 MiB, a diff would hide its last lines from `fullRound` (fix-diff.ts).
	const run = (...args: string[]) => spawnSync("git", ["--no-replace-objects", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-C", root, ...args], { encoding: "utf8", maxBuffer: Infinity });
	const git = (...args: string[]) => run(...args).stdout.trim();
	const commit = git("rev-parse", "--verify", "--quiet", `${job.branch}^{commit}`);
	if (commit === "") throw new Error(`${job.branch} is not in ${root}: pruned, or not brought back from its machine`);
	const [head, base] = [git("rev-parse", "HEAD"), git("merge-base", "HEAD", commit)];
	if (base === commit) throw new Error(`${job.branch} at ${commit.slice(0, 7)} adds nothing to HEAD (${head.slice(0, 7)}): nothing to review`);
	// Exit 1 is a conflict; the files are the lines after the tree's, up to the blank line before Git's messages.
	const merged = run("merge-tree", "--write-tree", "--name-only", "HEAD", commit);
	const files = merged.stdout.split("\n\n")[0]?.split("\n").slice(1).join(", ");
	const conflicts = merged.status === 1 ? `${job.branch} conflicts with main in ${files}; merge main into it first` : undefined;
	return { folder, root, commit, head, base, git, conflicts };
}

// The job's checks for its tip (docs/commands/review-needed.md, "The job's checks"): for each of `check`, `test` and `mutate`
// the tip's package.json declares, its latest line on the tip's clean tree, else its latest line, else none; `git` shows a file.
export function tipChecks(git: (...words: string[]) => string, tip: string, checks: string): (readonly [string, readonly string[] | undefined])[] {
	let scripts: readonly string[] = [];
	try {
		const { scripts: declared } = JSON.parse(git("show", `${tip}:package.json`)) as { readonly scripts?: Readonly<Record<string, unknown>> };
		scripts = ["check", "test", "mutate"].filter((name) => typeof declared?.[name] === "string");
	} catch {
		// No package.json at the tip, or a broken one: no checks.
	}
	const recorded = checks.split("\n").map((line) => line.split(" ")).filter((words) => words.length >= 4);
	return scripts.map((script) => [script, recorded.findLast((words) => words[0] === script && words.at(-2) === tip && words.at(-1) === "clean") ?? recorded.findLast(([name]) => name === script)]);
}

// Why no review of the worker's tip starts yet, or undefined: its conflict with HEAD (AR0809), then each script of `tipChecks` on its clean tree (AR0580),
// `check` and `test` passing, `mutate` with its counts, not capped below min(100, all its mutants) (AR0637, AR0696), any survivors named by the worker.
// Before a short check (`short`, AR0910) `mutate` need not run again: the full review it follows started only after it, and the fix changes no code.
export function untested(host: Host, job: JobRecord, at: { readonly git: (...words: string[]) => string; readonly commit: string; readonly conflicts?: string | undefined } = branchOf(host, job), short = shortCheck(host, job, at).follows !== undefined): string | undefined {
	const { git, commit: tip, conflicts } = at;
	if (conflicts !== undefined) return conflicts;
	const file = join(host.folder, job.id, "checks");
	const latest = job.machine === "local" ? tipChecks(git, tip, existsSync(file) ? readFileSync(file, "utf8") : "").filter(([script]) => !short || script !== "mutate") : [];
	const gaps = latest.flatMap(([script, words]) => {
		if (words === undefined) return [`no ${script}`];
		if (`${words.at(-2)} ${words.at(-1)}` !== `${tip} clean`) return [`${script} ran on ${words.at(-2) === tip ? "a dirty tree" : `${words.at(-2)?.slice(0, 7)}, not the tip`}`];
		if (script !== "mutate") return words[1] === "pass" ? [] : [words.slice(0, -2).join(" ")];
		const [, run = 0, survived, unrun = 0] = (/^mutate \w+ (\d+) run, (\d+) survived, (\d+) not run$/.exec(words.slice(0, -2).join(" ")) ?? []).map(Number);
		if (survived === undefined) return [`${words.slice(0, -2).join(" ")} without its counts`];
		const need = Math.min(100, run + unrun);
		return run >= need ? [] : [`mutate capped at --max ${run} (${run} run, ${survived} survived, ${unrun} not run of ${run + unrun}; it counts at ${need})`];
	});
	return gaps.length === 0 ? undefined : `${job.branch} at ${tip.slice(0, 7)} is reviewed only once the job's checks passed on its clean tip (check and test pass, mutate ran at least min(100, all) mutants): ${gaps.join(", ")}`;
}
