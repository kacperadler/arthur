import { rmSync } from "node:fs";
import { basename, join, matchesGlob } from "node:path";
import type { Host, Job, Plugin } from "@arthur/core/plugin";
import { type DeliveryPiece, deliveryPiece } from "./auto-merge.ts";
import { changelogCommand } from "./changelog.ts";
import { type CiEnd, type CiWaits, ciEnded, ciWaits } from "./ci-wait.ts";
import { type Commit, commitBoardCommand, commitPaths } from "./commit-board.ts";
import { contentSection } from "./content-review.ts";
import { ALWAYS_REVIEW, BUDGET_CAP, BUDGET_SCALE, checkOptions, STEP_SECONDS } from "./delivery-options.ts";
import { type HandBack, handBack } from "./hand-back.ts";
import { identityRequirement, mergeCommand } from "./merge-command.ts";
import { merging } from "./merge-recovery.ts";
import { type PassForward, passForward } from "./pass-forward.ts";
import { FEATURE, reviewCommand, reviewTask, worker } from "./review-command.ts";
import { reviewFiler } from "./review-file.ts";
import { reviewNeededCommand } from "./review-needed.ts";
import { failsSincePass, LIMIT, readReview, saveReview, settled } from "./review-records.ts";
import { named, recorded, wake } from "./review-wake.ts";
import { takeMainCommand } from "./take-main.ts";
import { pruneTicket } from "./ticket-prune.ts";
import { workerCriteria } from "./worker-criteria.ts";

// The delivery plugin (spec/roadmap.md, entry 52): the kind `review`, a read-only job on the reviewer role in a detached checkout
// of a worker's branch, on `roles.reviewer`'s model in a session of its own. It moves its ticket to review as it starts, and its
// verdict, `PASS` or `FAIL` alone on the last line, moves it to done or back to in-progress; with neither its run ends failed (the
// kind's `verdicts`) and is never filed. A branch gets at most 4 FAILs since its last PASS; the next review needs `Round: <n>` (`arthur review --round`)
// on the owner's word, and the wake of the fourth FAIL carries the procedure. docs/commands/review.md. Entry 53: `arthur
// review-needed`, the always-review list it and autopilot ask (`delivery.alwaysReview`), and the extension that records each
// job's checks: docs/commands/review-needed.md. Entry 54: `arthur merge`: docs/commands/merge.md. Entry 55: the hand-back after
// a FAIL (hand-back.ts): docs/commands/review.md, "Hand-back"; AR0910: the short check of its fix (fix-diff.ts). Entry 56: `arthur changelog`: docs/commands/changelog.md. Entry
// 59: `arthur merge --auto`, and the CI waits it leaves, polled while `arthur run` runs (ci-wait.ts); AR0576: the merge on its
// own after a PASS, a `no review` or CI passed (pass-forward.ts); a project file's piece, `delivery.project({ autoMerge: true })`.

const REVIEW = "review";
const TICKET = /^spec\/features\/([A-Z]+\d{4,})-[^/]+\/ticket\.md$/;
// The statuses a reviewed ticket may have: its worker started it, and a review moves it to review.
const REVIEWED = ["in-progress", "review", "done"];
// A job's id, `<date>-<kind>-<8 hex digits>`, the one name of a job's folder here.
const JOB = /^\d{4}-\d\d-\d\d-[a-z0-9-]+-[0-9a-f]{8}$/;

export function delivery(options: { readonly enabled?: boolean; readonly review?: { readonly alwaysReview?: readonly string[]; readonly budgetUsdPer1000Lines?: number; readonly budgetUsdCap?: number }; readonly merge?: { readonly stepSeconds?: number } } = {}): Plugin {
	let [loop, waits, passes]: [HandBack?, CiWaits?, PassForward?] = [];
	return {
		name: "delivery",
		module: import.meta.url,
		options,
		after: ["projects"],
		check: checkOptions,
		piece: deliveryPiece,
		start: () => [loop, waits, passes].forEach((each) => each?.start()),
		stop: () => [waits, passes].forEach((each) => each?.stop()),
		setup(host) {
			const scale = { scale: options.review?.budgetUsdPer1000Lines ?? BUDGET_SCALE, cap: options.review?.budgetUsdCap ?? BUDGET_CAP };
			const back = handBack(host, scale);
			loop = back;
			waits = ciWaits(host);
			const { forward } = (passes = passForward(host));
			const procedure = new URL("../roles/coordinator/review-limit.md", import.meta.url);
			const always = options.review?.alwaysReview ?? ALWAYS_REVIEW;
			const held = (path: string) => always.some((glob) => matchesGlob(path, glob));
			host.jobs.registerRole({ name: "reviewer", file: new URL("../roles/reviewer.md", import.meta.url), criteria: ["styleguide", "review", "verify"] });
			host.provide("prompt", (role: string, job: Job) => (role === "worker" ? workerCriteria(host, job) : undefined));
			// A ticket of Kind content (entry 132): the content rubric and the project's own content rules, for its reviewer and its worker.
			host.provide("prompt", (role: string, job: Job) => (role === "worker" || role === "reviewer" ? contentSection(host, job) : undefined));
			host.jobs.registerKind({ name: REVIEW, readOnly: true, role: "reviewer", verdicts: ["PASS", "FAIL"], file: reviewFiler(host) });
			host.jobs.beforeSpawn(({ kind, task, tickets, project }) => (kind === REVIEW ? refusal(host, task, tickets, project) : undefined));
			host.jobs.prepare(async (job, _env, continued) => {
				if (job.kind !== REVIEW || continued) return;
				const { branch = "", commit = "", follows } = head(job.task);
				// No hook or fsmonitor the repository's shared config names runs, nor a replacement (refs/replace): a program a job runs may have set them (AR0330, AR0384).
				const ran = await host.jobs.run(job.machine, ["git", "--no-replace-objects", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-C", job.worktree, "checkout", "--quiet", "--detach", commit]);
				if (ran.code !== 0) throw new Error(`${branch} at ${commit} cannot be checked out on machine ${job.machine}: ${ran.stderr.trim().split("\n").at(-1) ?? ""}`);
				saveReview(host, { id: job.id, ticket: TICKET.exec(job.tickets[0] ?? "")?.[1] ?? "", branch, commit, at: Date.now(), follows });
			});
			host.events.on("job-started", ({ data }) => {
				const review = readReview(host, typeof data === "object" && data !== null && "id" in data ? data.id : undefined);
				if (review !== undefined) host.board.move(review.ticket, "review");
			});
			// A dropped ticket's jobs freed, an unmerged branch too, and each that was in a run once it ends (AR0555); the lines go to the log.
			const dropped = async (project: string, ticket: string) => (await pruneTicket(host, project, ticket, [], true)).forEach((line) => console.log(`delivery: ${ticket} dropped: ${line}`));
			host.events.on("job-ended", ({ data }) => {
				const id = typeof data === "object" && data !== null && "id" in data ? data.id : undefined;
				const review = readReview(host, id);
				const verdict = review && settled(host, review).verdict;
				// Every run's end goes to the hand-back (queued, so it acts after the moves below); a PASS's branch is pushed.
				if (typeof id === "string") back.ended(id, review, verdict);
				// A dropped ticket's job is pruned as the drop prunes, once every handler of this end has read it (orchestration's wake
				// reads its final message), whatever the order of the plugins; the drop ended its hand-back already.
				const job = host.jobs.list().find((each) => each.id === id);
				for (const ticket of new Set(job?.tickets.map((path) => basename(FEATURE.exec(path)?.[1] ?? "").split("-")[0] ?? "")))
					if (job !== undefined && host.board.get(ticket)?.status === "dropped") setImmediate(() => dropped(job.project, ticket).catch((error: Error) => console.error(`delivery: ${ticket} dropped: ${error.message}`)));
				if (review === undefined || (verdict !== "PASS" && verdict !== "FAIL") || host.board.get(review.ticket)?.status === "dropped") return;
				host.board.move(review.ticket, verdict === "PASS" ? "done" : "in-progress");
				if (verdict === "FAIL") return;
				// `github.push` (entry 58), when a plugin provides it, pushes the reviewed branch, its line to the log; then the merge on its own (pass-forward.ts).
				const branch = { project: host.jobs.list().find((job) => job.id === review.id)?.project ?? "", branch: review.branch };
				void Promise.all(host.collect<Promise<string>>("github.push", branch)).then((lines) => lines.forEach((line) => console.log(line)));
				forward(branch.project, review.branch.slice("arthur/".length), `Review ${review.id} says PASS on ${review.ticket}, ${review.branch} at ${review.commit.slice(0, 7)}.`, review.id);
			});
			host.events.on("stop-all", () => back.cancel());
			host.events.on("room-back", () => back.retry());
			host.events.on("ticket-moved", ({ data }) => {
				const { id, project, to } = (data ?? {}) as { readonly id?: unknown; readonly project?: unknown; readonly to?: unknown };
				if (to === "dropped" && typeof id === "string" && typeof project === "string") return dropped(project, id);
			});
			// Asked by the core's prune: the job's own folder here (`checks`, the CI wait) and `review-needed`'s answer of it go with
			// its record; delivery's record of a review, `reviews/<id>.json`, stays for the FAIL counts and the costs.
			host.provide("jobs.keep", ({ id }: { readonly id: string }) => void (JOB.test(id) && [join(host.folder, id), join(host.folder, "review-needed", `${id}.json`)].forEach((path) => rmSync(path, { recursive: true, force: true }))));
			// Asked with the job-ended data and the final message the wake shows: a review of this home by its record, one in
			// no home (an eval's) by the record its data names.
			host.provide("coordinator.wake", (job: Readonly<Record<string, unknown>>, result?: unknown) => {
				const review = job.kind === REVIEW ? readReview(host, job.id) : undefined;
				const seen = review ? recorded(host, review) : job.kind === REVIEW ? named(job, result) : undefined;
				// A review of a ticket dropped before it ended: nothing of the verdict's steps happens (AR0555).
				if (seen !== undefined && host.board.get(seen.review.ticket)?.status === "dropped")
					return `Review ${seen.review.id} ended on ${seen.review.ticket}, which is dropped: it is not filed, nothing is handed back, and delivery prunes it with the ticket's other jobs. Nothing to do.`;
				return seen ? wake(seen, procedure) : back.wake(job.id);
			});
			host.commands.register(reviewCommand(host, procedure, scale));
			host.commands.register(reviewNeededCommand(host, held));
			host.commands.register(mergeCommand(host, new URL("../roles/coordinator/after-merge.md", import.meta.url), held, options.merge?.stepSeconds ?? STEP_SECONDS));
			host.commands.register(takeMainCommand(host));
			host.commands.register(changelogCommand(host));
			host.commands.register(commitBoardCommand(host, options.merge?.stepSeconds ?? STEP_SECONDS));
			// Asked by projects' `arthur init` with the files it wrote: `{ project, subject, paths }` committed as `arthur commit-board` commits the board.
			host.provide("delivery.commit", (asked: Commit) => commitPaths(host, options.merge?.stepSeconds ?? STEP_SECONDS, asked));
			host.jobs.registerExtension(new URL("./checks-extension.ts", import.meta.url));
			// Asked with a project and paths from its root (orchestration's autopilot): those on the list, the same in every project.
			host.provide("delivery.alwaysReview", ({ paths }: { readonly paths: readonly string[] }) => paths.filter(held));
			// Asked by github's poll as a run ends on a branch: true when a CI wait woke the job's owner for it (ci-wait.ts).
			host.provide("delivery.ciEnded", (end: CiEnd) => ciEnded(host, end, forward));
			// Asked by session, which makes no restart while a merge runs (AR0691): `{ project, job }` of each merge in a run.
			host.provide("delivery.merging", () => merging(host));
			// `arthur doctor` and the start of `arthur run`: git's identity for a merge commit in each project's checkout, told before
			// a review is paid for, not by `arthur merge` after it.
			host.provide("doctor", () => host.board.projects().map(({ name, path }) => identityRequirement(name, path)));
		},
	};
}

// The lines `arthur review` writes in a review's task before its first blank line: `Branch:`, `Commit:`, `Follows:` and `Round:`.
function head(task: string): { readonly branch?: string; readonly commit?: string; readonly follows?: string; readonly round?: number } {
	const lines = task.split(/\n\s*\n/)[0] ?? "";
	const round = /^Round: ([1-9]\d*)$/m.exec(lines)?.[1];
	return { branch: /^Branch: (arthur\/\S+)$/m.exec(lines)?.[1], commit: /^Commit: ([0-9a-f]{7,40})$/m.exec(lines)?.[1], follows: /^Follows: ([\w-]+)$/m.exec(lines)?.[1], round: round === undefined ? undefined : Number(round) };
}

// Why a review may not start, if it may not: its one ticket, on the board and started; its branch and commit; its round; and its task, only what `reviewTask` builds now for the ended worker its branch names, at its tip (AR0357), in that worker's project (AR0431).
function refusal(host: Host, task: string, tickets: readonly string[], project: string): string | undefined {
	const [path = ""] = tickets;
	const id = TICKET.exec(path)?.[1];
	if (tickets.length !== 1 || id === undefined) return `a review names its one ticket on a line Ticket: spec/features/<id>-<slug>/ticket.md; its task names ${tickets.length === 0 ? "none" : tickets.join(", ")}`;
	const status = host.board.get(id)?.status;
	if (status === undefined) return `${id} is not on the board`;
	if (!REVIEWED.includes(status)) return `${id} is ${status}; a review is of a ticket in-progress, review or done`;
	const { branch, commit, round } = head(task);
	if (branch === undefined || commit === undefined)
		return "a review names the branch and commit it reviews on lines Branch: arthur/<worker job> and Commit: <sha>, below its Ticket: line; arthur review <worker job> writes them";
	const fails = failsSincePass(host, branch);
	const next = fails.length + 1;
	if (round !== undefined && round !== next) return `round ${round} is not the next one of ${branch}: it has ${fails.length} FAIL${fails.length === 1 ? "" : "s"} since its last PASS, so the next round is ${next}`;
	if (round === undefined && fails.length >= LIMIT)
		return `${fails.length} FAILs on ${branch} since its last PASS: ${fails.join(", ")}; the owner decides what comes next, and only on his word: arthur review ${branch.slice("arthur/".length)} --round ${next}`;
	try {
		const job = worker(host, branch.slice("arthur/".length));
		if (job.project === project && reviewTask(host, job, round).task === task) return undefined;
	} catch {}
	return "a review's task is what arthur review writes; spawn it with arthur review <worker job>";
}

delivery.project = (piece: DeliveryPiece) => ({ delivery: piece });
