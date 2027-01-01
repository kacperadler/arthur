import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Host } from "@arthur/core/plugin";

// Delivery's record of each review job (spec/roadmap.md, entry 52), `<folder>/reviews/<id>.json`, written by the review's
// prepare: its ticket, the branch and commit it reviews, the full review a short check follows (AR0910), when it started, and its
// verdict and cost (USD, as the core's record holds it) once its run ended, with a FAIL's `recheck` and the findings a short check
// reads. The core's record of a read-only kind names no branch and goes with `arthur prune`; this one stays, so a pruned FAIL
// still counts, and a pruned review's cost still reaches the ticket's outcome.

export type Verdict = "PASS" | "FAIL" | "none";
export type Recheck = "fix" | "full";
export type Review = { readonly id: string; readonly ticket: string; readonly branch: string; readonly commit: string; readonly at: number; readonly follows?: string; readonly verdict?: Verdict; readonly cost?: string; readonly recheck?: Recheck; readonly findings?: string };

// The FAILs since the last PASS a branch may have, each handed back (hand-back.ts); the next review needs the owner's word (`--round`).
export const LIMIT = 4;
// A job id, the only name a record file takes, so an event's `id` never leads out of the folder.
const ID = /^[\w-]+$/;

const folder = (host: Host) => join(host.folder, "reviews");

export function saveReview(host: Host, review: Review): void {
	mkdirSync(folder(host), { recursive: true });
	const draft = join(folder(host), `.${review.id}.${process.pid}`);
	writeFileSync(draft, `${JSON.stringify(review)}\n`);
	renameSync(draft, join(folder(host), `${review.id}.json`));
}

// Undefined when `id` is no review this plugin prepared.
export function readReview(host: Host, id: unknown): Review | undefined {
	if (typeof id !== "string" || !ID.test(id)) return undefined;
	const path = join(folder(host), `${id}.json`);
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
		throw error;
	}
	try {
		return JSON.parse(text) as Review;
	} catch (error) {
		throw new Error(`${path}: not a review record (${(error as Error).message}); restore it or remove it`);
	}
}

// The verdict is the last line of the final message, exactly `PASS` or `FAIL`; anything else, a `PASS` above other text
// included, is none.
export function verdictOf(result: string): Verdict {
	const last = result.trimEnd().split("\n").at(-1)?.trim();
	return last === "PASS" || last === "FAIL" ? last : "none";
}

// What the review after a FAIL checks (AR0910): the fix alone when the line above the verdict, blank ones skipped, is exactly
// `Recheck: fix`; any other line, or none, is a full round.
export function recheckOf(result: string): Recheck {
	return result.split("\n").map((line) => line.trim()).filter((line) => line !== "").at(-2) === "Recheck: fix" ? "fix" : "full";
}

// A review's record once its run ended, its verdict kept in it with the run's cost the first time it is read: none for a run that
// did not finish; no verdict while it runs, or when the core's record went before one was kept.
export function settled(host: Host, review: Review): Review {
	if (review.verdict !== undefined) return review;
	const job = host.jobs.list().find((each) => each.id === review.id);
	if (job === undefined || host.jobs.running().includes(review.id)) return review;
	const result = job.state === "ended" && job.reason === "finished" ? host.jobs.result(review.id) : "";
	const [verdict, recheck] = [verdictOf(result), recheckOf(result)];
	const done = { ...review, verdict, cost: job.cost, ...(verdict === "FAIL" && { recheck }), ...(verdict === "FAIL" && recheck === "fix" && { findings: result.trim() }) };
	saveReview(host, done);
	return done;
}

// The reviews of `branch` delivery prepared, oldest first, each with its verdict as `settled` gives it.
export function reviewsOf(host: Host, branch: string): (readonly [Review, Verdict | undefined])[] {
	const names = existsSync(folder(host)) ? readdirSync(folder(host)) : [];
	const reviews = names.flatMap((name) => (name.endsWith(".json") ? (readReview(host, name.slice(0, -".json".length)) ?? []) : []));
	return reviews
		.filter((review) => review.branch === branch)
		.sort((a, b) => a.at - b.at)
		.map((review) => settled(host, review))
		.map((review) => [review, review.verdict] as const);
}

// The FAIL reviews of `branch` since its last PASS, oldest first; a review that runs, or has no verdict, is no round.
export function failsSincePass(host: Host, branch: string): string[] {
	const verdicts = reviewsOf(host, branch);
	const pass = verdicts.findLastIndex(([, verdict]) => verdict === "PASS");
	return verdicts.slice(pass + 1).flatMap(([review, verdict]) => (verdict === "FAIL" ? [review.id] : []));
}

// The `no review` answer `arthur review-needed` kept for job `id` at `tip` (`<folder>/review-needed/<id>.json`, which no job's
// sandbox grants, unlike its own `<folder>/<id>/`: AR0499); none when missing or broken.
export function noReview(host: Host, id: string, tip: string): string | undefined {
	try {
		const { answer, commit } = JSON.parse(readFileSync(join(host.folder, "review-needed", `${id}.json`), "utf8")) as { answer?: unknown; commit?: unknown };
		return commit === tip && typeof answer === "string" && answer.startsWith("no review") ? answer : undefined;
	} catch {}
}
