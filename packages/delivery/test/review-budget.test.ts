import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { until } from "@arthur/core/testing";
import { BUDGET_CAP, BUDGET_SCALE } from "../src/delivery-options.ts";
import { budgetLine, changedLines, grownBudget } from "../src/review-budget.ts";
import { load, reviews } from "./review-setup.ts";

// A review's budget grows with the branch's diff (AR0788): the core default for a small one, scale USD per 1000 changed
// lines once that passes it, up to the cap; arthur review prints the budget it gave and why, and the hand-back's next
// review uses the same budget.

const DEFAULTS = { scale: BUDGET_SCALE, cap: BUDGET_CAP };
// `many(n)` lines of code, committed on the worker's branch to grow its diff.
const many = (n: number) => Array.from({ length: n }, (_, i) => `export const a${i} = ${i};`).join("\n") + "\n";

test("the budget grows from the default with the changed lines, rounded to cents, up to the cap; at or under the default, or with no limit (0), it stays", () => {
	assert.equal(grownBudget(800, 2, DEFAULTS), undefined, "800 lines at $2.5 per 1000 are exactly the default of $2");
	assert.equal(grownBudget(804, 2, DEFAULTS), 2.01, "the first cent above it grows");
	assert.equal(grownBudget(2140, 2, DEFAULTS), 5.35);
	assert.equal(grownBudget(10000, 2, DEFAULTS), 10, "the cap holds");
	assert.equal(grownBudget(10000, 0, DEFAULTS), undefined, "a default of 0 is no limit, which covers any diff");
	assert.equal(grownBudget(10000, 2, { scale: 0, cap: 10 }), undefined, "a scale of 0 never grows");
	assert.equal(grownBudget(10000, 2, { scale: 2.5, cap: 1 }), undefined, "a cap under the default never grows");
	assert.equal(grownBudget(0, 2, DEFAULTS), undefined, "an empty diff keeps the default");
	assert.equal(grownBudget(2140, 1, DEFAULTS), 5.35, "a default of $1 grows too");
	assert.equal(grownBudget(2141, 2, DEFAULTS), 5.35, "5.3525 rounds down to cents");
	assert.equal(grownBudget(2143, 2, DEFAULTS), 5.36, "5.3575 rounds up to cents");
});

test("the printed line names the budget and the changed lines, $0 as no limit and one line in the singular", () => {
	assert.equal(budgetLine(5.35, 2140), "budget $5.35 for 2140 changed lines");
	assert.equal(budgetLine(1, 1), "budget $1.00 for 1 changed line");
	assert.equal(budgetLine(0, 42), "budget $0 (no limit) for 42 changed lines");
});

test("changed lines are the insertions plus deletions of git diff --numstat; a binary file counts none", () => {
	assert.equal(changedLines(() => "3\t1\ta.ts\n-\t-\tb.png\n10\t0\tc.ts", "a..b"), 14);
	assert.equal(changedLines(() => "", "a..b"), 0);
	assert.equal(changedLines(() => "2\t3\t7", "a..b"), 5, "a path that is a number, as a file named 7, is no count");
});

test("the configured scale and cap, delivery({ review: ... }), replace the defaults", async (t) => {
	const steep = await load(t, { options: { review: { budgetUsdPer1000Lines: 10, budgetUsdCap: 4 } } });
	const capped = await steep.worker();
	writeFileSync(join(capped.worktree, "big.ts"), many(2139));
	steep.git(capped.worktree, "add", "big.ts");
	steep.git(capped.worktree, "commit", "--quiet", "-m", "big");
	const low = await steep.review("Missing test.\n\nFAIL", capped.id);
	assert.equal(steep.field(low.id, "budget"), "4", "$10 per 1000 on 2140 lines is $21.40; the configured cap of $4 holds");
	const gentle = await load(t, { options: { review: { budgetUsdPer1000Lines: 1 } } });
	const grown = await gentle.worker();
	writeFileSync(join(grown.worktree, "big.ts"), many(2139));
	gentle.git(grown.worktree, "add", "big.ts");
	gentle.git(grown.worktree, "commit", "--quiet", "-m", "big");
	const slow = await gentle.review("Missing test.\n\nFAIL", grown.id);
	assert.equal(gentle.field(slow.id, "budget"), "2.14", "$1 per 1000 on 2140 lines, under the default cap");
});

test("arthur review spawns a small diff's review with the core default and a large one's with the grown budget, capped, and prints the budget it gave and why", async (t) => {
	const { git, worker, review, field } = await load(t);
	const job = await worker();
	const small = await review("Missing test.\n\nFAIL", job.id);
	assert.equal(field(small.id, "budget"), "2", "1 changed line keeps the core default of $2");
	assert.match(small.err, /^budget \$2\.00 for 1 changed line$/m);
	// 2139 more lines and a binary file, which counts none: 2140 changed lines, $5.35 at $2.5 per 1000.
	const worktree = job.worktree;
	writeFileSync(join(worktree, "big.ts"), many(2139));
	writeFileSync(join(worktree, "logo.png"), Buffer.from([0, 1, 2, 0]));
	git(worktree, "add", "big.ts", "logo.png");
	git(worktree, "commit", "--quiet", "-m", "big");
	const grown = await review("Missing test.\n\nFAIL", job.id);
	assert.equal(field(grown.id, "budget"), "5.35");
	assert.match(grown.err, /^budget \$5\.35 for 2140 changed lines$/m);
	writeFileSync(join(worktree, "huge.ts"), many(4000));
	git(worktree, "add", "huge.ts");
	git(worktree, "commit", "--quiet", "-m", "huge");
	const capped = await review("Missing test.\n\nFAIL", job.id);
	assert.equal(field(capped.id, "budget"), "10", "6140 changed lines would be $15.35; the cap of $10 holds");
	assert.match(capped.err, /^budget \$10\.00 for 6140 changed lines$/m);
});

test("the hand-back's next review gets the same grown budget as arthur review gave the branch's diff", async (t) => {
	const { fake, git, worker, review, ended, field, step } = await load(t, { start: true });
	const job = await worker();
	const worktree = job.worktree;
	writeFileSync(join(worktree, "big.ts"), many(2139));
	git(worktree, "add", "big.ts");
	git(worktree, "commit", "--quiet", "-m", "big");
	const first = await review("Missing test.\n\nFAIL", job.id);
	assert.equal(field(first.id, "budget"), "5.35");
	await until("the worker continued", () => step(job.id) === "continued");
	fake.emit("job-ended", { id: first.id, state: "ended" });
	await until("the continued run's end", () => fake.host.jobs.result(job.id).startsWith("Missing test."));
	await ended(job.id);
	await until("the next review", () => step(job.id) === "reviewing");
	const [next = ""] = reviews(fake).filter((id) => id !== first.id);
	assert.equal(field(next, "budget"), "5.35", "the unchanged tip's diff grows the same budget");
});
