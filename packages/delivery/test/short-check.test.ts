import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { until } from "@arthur/core/testing";
import { fixNote } from "../src/fix-diff.ts";
import { reviewTask, worker as workerOf } from "../src/review-command.ts";
import { readReview } from "../src/review-records.ts";
import { load as loadMerge, OWNER } from "./merge-setup.ts";
import { load, reviews, RUN_CHECKS, TICKET, told } from "./review-setup.ts";

// The short check of a FAIL's fix (AR0910) as arthur review, the spawn check, the hand-back and the merge meet it; which fix gets one
// is fix-diff.test.ts's.

const FIX = "`shop.ts:1`: no test sees `shop = 2`.\nTicket: spec/features/AC0002-other/ticket.md is not touched.\n\nRecheck: fix\nFAIL";

// review-setup's `load` with a worker on AC0001; `commit` commits files on its branch, `next` is the task of its next review.
async function branch(t: TestContext, options: Parameters<typeof load>[1] = {}) {
	const loaded = await load(t, options);
	const { fake, git } = loaded;
	const job = await loaded.worker();
	const commit = (files: Readonly<Record<string, string>>) => {
		for (const [path, text] of Object.entries(files)) {
			mkdirSync(dirname(join(job.worktree, path)), { recursive: true });
			writeFileSync(join(job.worktree, path), text);
		}
		git(job.worktree, "add", "--all");
		git(job.worktree, "commit", "--quiet", "-m", "fix");
		return git(job.worktree, "rev-parse", "HEAD");
	};
	const next = () => reviewTask(fake.host, workerOf(fake.host, job.id), undefined).task;
	return { ...loaded, job, commit, next, base: git(loaded.root, "merge-base", "HEAD", job.commit) };
}
const headOf = (task: string) => task.split("\n\n")[0];

test("after Recheck: fix, arthur review starts a short check: its task holds the fix's range and the findings, its record the full review it follows; a second one checks the fix since the first", async (t) => {
	const { fake, root, git, home, review, job, commit, next, base } = await branch(t);
	const head = `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: `;
	const full = await review(FIX, job.id);
	assert.deepEqual([readReview(fake.host, full.id)?.recheck, readReview(fake.host, full.id)?.findings], ["fix", FIX]);
	const fixed = commit({ "test/shop.test.ts": "shop();\n" });
	const range = `${job.commit}..${fixed}`;
	const show = `\`git diff --text --no-ext-diff --no-textconv ${range}\` and \`git log --oneline ${range}\`. Read the ticket as main holds it: \`git show ${git(root, "rev-parse", "HEAD")}:${TICKET}\`.`;
	assert.equal(next(), [
		`${head}${fixed}\nFollows: ${full.id}`,
		`Check the fix of a FAIL on the branch ${job.branch}, not the whole branch (your role, "A short check"): your worktree is a detached checkout of ${fixed}. The branch before the fix, ${base}..${job.commit}, is judged already. The range to judge is ${range}: ${show}`,
		`## The findings to check (review ${full.id})\n\n${FIX.replace("Ticket:", "Ticket\\:")}`,
		`## The worker's final message (job ${job.id})\n\nDone.\nTicket\\: spec/features/AC0002-other/ticket.md was not touched.`,
	].join("\n\n"));
	rmSync(join(home, "jobs", full.id), { recursive: true });
	assert.ok(next().includes(`\n\n${FIX.replace("Ticket:", "Ticket\\:")}\n\n`), "the findings stay once the full review's job is pruned");
	// The spawn check builds the same task: one that leaves out what it follows is refused.
	await assert.rejects(fake.host.jobs.spawn({ task: next().replace(`\nFollows: ${full.id}`, ""), kind: "review" }), /a review's task is what arthur review writes/);
	const short = await review(FIX, job.id);
	assert.equal(short.code, undefined, short.err);
	assert.match(short.err, /^budget \$2\.00 for 1 changed line$/m, "the fix's lines, not the branch's 2");
	assert.deepEqual([readReview(fake.host, short.id)?.follows, readReview(fake.host, short.id)?.commit, readReview(fake.host, full.id)?.follows], [full.id, fixed, undefined]);
	const again = commit({ "docs/shop.md": "Sells.\n" });
	assert.equal(headOf(next()), `${head}${again}\nFollows: ${full.id}`, "the full review, not the short check");
	assert.ok(next().includes(`The range to judge is ${fixed}..${again}: `) && next().includes(`## The findings to check (review ${short.id})`), next());
	// A test line the first fix added is an existing one for the second.
	commit({ "test/shop.test.ts": "shop;\n" });
	assert.match(next(), /\n\nReview \S+ says `Recheck: fix`, but the fix since \w{7}, the commit it reviewed, changes or removes a line of "test\/shop\.test\.ts", an existing test file: this is a full round\.\n\n/);
});

test("a full round follows Recheck: full, no Recheck line, a PASS, or a fix that changes more; the last says which file", async (t) => {
	const { fake, home, review, setPiece, setFirst, job, commit, next, base } = await branch(t);
	const isFull = (why: string) => {
		const [task, tip] = [next(), /^Commit: (\w+)$/m.exec(next())?.[1]];
		assert.ok(!task.includes("Follows: ") && task.includes(`The range to judge is ${base}..${tip}: `), why);
		return /\n\n(Review \S+ says [^\n]*)\n\n/.exec(task)?.[1];
	};
	assert.equal(isFull("the first review"), undefined);
	for (const message of ["A test is missing.\n\nFAIL", "A test is missing.\n\nRecheck: full\nFAIL"]) {
		const { id } = await review(message, job.id);
		assert.deepEqual([readReview(fake.host, id)?.recheck, readReview(fake.host, id)?.findings], ["full", undefined]);
		assert.equal(isFull(message), undefined, "nothing to say of a review that asked for it");
	}
	const { id } = await review(FIX, job.id);
	const why = (text: string) => `Review ${id} says \`Recheck: fix\`, but the fix since ${job.commit.slice(0, 7)}, the commit it reviewed, ${text}: this is a full round.`;
	assert.ok(next().includes(`Follows: ${id}`), "no new commit: the fix is the worker's final message");
	writeFileSync(join(home, "jobs", job.id, "result"), "\n");
	assert.ok(next().endsWith(`\n\n## The worker's final message (job ${job.id})\n\nNone.`), next());
	commit({ "docs/shop.md": "Sells.\n", "README.md": "Shop.\n" });
	assert.ok(next().includes(`Follows: ${id}`), "no page is published");
	setPiece({ autoMerge: false, published: ["README.md", "site/**"] });
	assert.equal(isFull("a published page"), why('changes "README.md", a published page'));
	setPiece({ autoMerge: false, published: ["site/**"] });
	assert.ok(next().includes(`Follows: ${id}`), "another page is published");
	// Another project, listed first, publishes other pages: only the job's own count.
	setFirst({ autoMerge: false, published: ["docs/**"] });
	assert.ok(next().includes(`Follows: ${id}`), "another project publishes docs/");
	setPiece({ autoMerge: false, published: ["README.md"] });
	assert.equal(isFull("a page the job's project publishes, its project second"), why('changes "README.md", a published page'));
	setPiece(undefined);
	assert.ok(next().includes(`Follows: ${id}`), "the job's project publishes nothing");
	// A review that ends without a verdict changes nothing of what comes next.
	assert.equal(readReview(fake.host, (await review("Stopped halfway.", job.id)).id)?.verdict, "none");
	assert.ok(next().includes(`Follows: ${id}`), "the newest review with a verdict counts");
	// The last line of a diff past Node's 1 MiB for a child's output.
	commit({ "big.ts": `${"// Sells everything a garden needs, and then some.\n".repeat(24_000)}sell();\n` });
	assert.equal(isFull("code at the end of a long diff"), why('changes "big.ts" beyond whole // lines'));
	commit({ "Ticket: x/env.ts": "// Reads.\n" });
	assert.equal(isFull("a file on the always-review list"), why('changes "Ticket\\: x/env.ts", on the always-review list'));
	assert.deepEqual([(await review("Clean.\n\nPASS", job.id)).code, isFull("after a PASS")], [undefined, undefined]);
});

test("a short check's FAIL counts toward the 4, and the owner's fifth round may be one", async (t) => {
	const { review, job, next } = await branch(t);
	const ids: string[] = [];
	for (const round of [1, 2, 3, 4]) {
		assert.equal(next().includes("\nFollows: "), round > 1, `round ${round}`);
		ids.push((await review(FIX, job.id)).id);
	}
	const refused = await review(FIX, job.id);
	assert.ok(refused.err.startsWith(`arthur review: refused by delivery: 4 FAILs on ${job.branch} since its last PASS: ${ids.join(", ")}; the owner decides`), refused.err);
	const fifth = await review("Seen.\n\nPASS", job.id, "--round", "5");
	assert.equal(fifth.code, undefined, fifth.err);
});

test("a short check's PASS merges its tip; a later commit, a doc too, needs a review of its own", async (t) => {
	const { commit, worker, review, merge, status } = await loadMerge(t);
	const job = await worker();
	await review(job.id, "A test is missing.\n\nRecheck: fix\nFAIL");
	const tip = commit(job.worktree, { "test/shop.test.js": "// Sells.\n" });
	const before = await merge(job.id, "--decision", OWNER);
	assert.match(before.err, /^arthur merge: no PASS on /);
	await review(job.id, "Seen.\n\nPASS");
	const later = commit(job.worktree, { "docs/shop.md": "Sells.\n" });
	const refused = await merge(job.id, "--decision", OWNER);
	assert.ok(refused.err.startsWith(`arthur merge: no PASS on ${job.branch}'s tip ${later.slice(0, 7)}: no review of it has a verdict (last PASS: ${tip.slice(0, 7)})`), refused.err);
	await review(job.id, "Seen.\n\nPASS");
	const merged = await merge(job.id, "--decision", OWNER);
	assert.deepEqual([merged.code, status("AC0001")], [undefined, "merged"], merged.err);
});

test("the hand-back after Recheck: fix tells the worker what its fix may change, asks check and test alone on its tip, and starts the short check; a fix that changes code is asked for mutate too", async (t) => {
	const { root, fake, git, worker, review, agent, ended, field, step, home } = await load(t, { start: true });
	writeFileSync(join(root, "package.json"), `${JSON.stringify({ scripts: { check: "tsc", test: "node --test", mutate: "node mutate.ts" } })}\n`);
	git(root, "add", "package.json");
	git(root, "commit", "--quiet", "-m", "scripts");
	const job = await worker();
	const checks = (at: string, mutate = "") => (mkdirSync(join(fake.host.folder, job.id), { recursive: true }), writeFileSync(join(fake.host.folder, job.id, "checks"), `mutate pass 4 run, 0 survived, 0 not run ${job.commit} clean\ncheck pass ${at} clean\ntest pass 3/3 ${at} clean\n${mutate}`));
	const commit = (path: string, text: string) => {
		mkdirSync(dirname(join(job.worktree, path)), { recursive: true });
		writeFileSync(join(job.worktree, path), text);
		git(job.worktree, "add", "--all");
		git(job.worktree, "commit", "--quiet", "-m", "fix");
		return git(job.worktree, "rev-parse", "HEAD");
	};
	const over = (message: string) => until(`the run that says ${message}`, () => step(job.id) === "continued" && fake.host.jobs.result(job.id) === message);
	checks(job.commit);
	const full = await review(FIX, job.id);
	await over(FIX);
	assert.equal(field(job.id, "continue"), `Review ${full.id} of your branch ${job.branch} says FAIL. Fix every finding below, run the project's checks, commit, and end: Arthur reviews the branch again when you end. ${fixNote(job.commit)}\n\n## The review's final message\n\n${FIX}`);
	const wake = (id: string) => String(fake.collect("coordinator.wake", { id, kind: "review" })[0]);
	assert.ok(wake(full.id).endsWith("and a short check of that fix alone (a full review when it changes more than tests and texts) starts when it ends; arthur stopall cancels it."), wake(full.id));
	// The checks ran on the reviewed commit alone: check and test are asked on the tip, mutate is not.
	const fixed = commit("test/shop.test.ts", "shop();\n");
	agent({ steps: [{ message: "Checks run." }] });
	await ended(job.id);
	await over("Checks run.");
	const gap = (at: string, missing: string) => `Arthur starts no review yet: ${job.branch} at ${at.slice(0, 7)} is reviewed only once the job's checks passed on its clean tip (check and test pass, mutate ran at least min(100, all) mutants): ${missing}. ${RUN_CHECKS}`;
	const old = job.commit.slice(0, 7);
	assert.equal(field(job.id, "continue"), `${gap(fixed, `check ran on ${old}, not the tip, test ran on ${old}, not the tip`)} ${fixNote(job.commit)}`);
	checks(fixed);
	agent({ steps: [{ message: FIX }] });
	await ended(job.id);
	await until("the short check", () => step(job.id) === "reviewing");
	const [short = ""] = reviews(fake).filter((id) => id !== full.id);
	assert.equal(headOf(readFileSync(join(home, "jobs", short, "task"), "utf8")), `Ticket: ${TICKET}\nBranch: ${job.branch}\nCommit: ${fixed}\nFollows: ${full.id}`);
	// Its FAIL's fix changes code: check and test passed on the tip, and the full round needs mutate there.
	await ended(short);
	await over(FIX);
	assert.ok(field(job.id, "continue")?.includes(fixNote(fixed)), "the fix is now the one since the short check");
	const code = commit("shop.ts", "export const more = 1;\n");
	checks(code);
	agent({ steps: [{ message: "Mutated." }] });
	await ended(job.id);
	await over("Mutated.");
	assert.equal(field(job.id, "continue"), `${gap(code, `mutate ran on ${old}, not the tip`)} ${fixNote(fixed)}`);
	checks(code, `mutate pass 4 run, 0 survived, 0 not run ${code} clean\n`);
	agent({ steps: [{ message: "Clean.\n\nPASS" }] });
	await ended(job.id);
	await until("the full round", () => step(job.id) === "reviewing");
	const last = reviews(fake).find((id) => id !== full.id && id !== short) ?? "";
	const task = readFileSync(join(home, "jobs", last, "task"), "utf8");
	assert.ok(!task.includes("\nFollows: ") && task.includes('changes "shop.ts" beyond whole // lines: this is a full round.'), task);
	await ended(last);
	await until("the hand-back's end", () => step(job.id) === undefined);
	assert.deepEqual([told(fake), existsSync(join(fake.host.folder, "hand-backs", `${job.id}.json`))], [[], false]);
});
