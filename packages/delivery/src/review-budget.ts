// A review's budget grows with its branch's diff (AR0788): the core default (`jobs.budgetUsd`) for a small one, `scale` USD
// per 1000 changed lines once that passes it, capped at `cap`. The scale and the cap are delivery's options
// `review.budgetUsdPer1000Lines` and `review.budgetUsdCap` (delivery-options.ts); docs/commands/review.md, "The budget".

export type BudgetScale = { readonly scale: number; readonly cap: number };
// The branch to judge as `branchOf` (review-command.ts) gives it: Git in the main checkout, where the branch leaves HEAD, and its tip.
type Branch = { readonly git: (...args: string[]) => string; readonly base: string; readonly commit: string };

// The changed lines of `range`: insertions plus deletions of `git diff --numstat`; a binary file counts none.
export function changedLines(git: (...args: string[]) => string, range: string): number {
	return git("diff", "--numstat", range)
		.split("\n")
		.reduce((sum, row) => sum + row.split("\t", 2).reduce((cells, cell) => cells + (Number(cell) || 0), 0), 0);
}

// The budget `lines` changed lines grow, rounded to cents, or undefined where the spawn's default `usd` holds: a diff the
// scale keeps at or under it, and a default of 0 (no limit), which covers any diff.
export function grownBudget(lines: number, usd: number, { scale, cap }: BudgetScale): number | undefined {
	const grown = Math.min(cap, Math.round((lines * scale) / 10) / 100);
	return usd > 0 && grown > usd ? grown : undefined;
}

// The line `arthur review` prints, the budget it gave and why: the started record's budget, so a free model's 0 is told as it is.
export function budgetLine(usd: number, lines: number): string {
	return `budget ${usd === 0 ? "$0 (no limit)" : `$${usd.toFixed(2)}`} for ${lines} changed line${lines === 1 ? "" : "s"}`;
}

// What the worker's review is spawned with: `budgetUsd` for the spawn (undefined keeps the core default `usd`) and the diff's
// lines, from which `arthur review` prints the budget it gave and why. The hand-back's next review uses the same budget.
export function reviewBudget({ git, base, commit }: Branch, usd: number, scale: BudgetScale): { readonly budgetUsd: number | undefined; readonly lines: number } {
	const lines = changedLines(git, `${base}..${commit}`);
	return { budgetUsd: grownBudget(lines, usd, scale), lines };
}
