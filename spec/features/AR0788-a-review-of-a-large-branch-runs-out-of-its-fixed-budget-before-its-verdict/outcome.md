# AR0788 - Outcome

- Merged: 2026-12-17, `31747d43`
- Branch: arthur/2026-12-14-worker-341bf68d
- Reviews: review-1.md FAIL, review-2.md FAIL, review-3.md FAIL, review-4.md PASS
- Cost: worker $77.01, reviews $2.68; review rounds 4

## What went in

- packages/delivery/src/review-budget.ts: computes a review's budget from the diff's changed lines (`changedLines`, `grownBudget`, `reviewBudget`) and the printed line (`budgetLine`).
- packages/delivery/src/review-command.ts: spawns the review with the grown budget beside main's `ignoreRestart`, and prints `budget $X for N changed lines` after a successful spawn.
- packages/delivery/src/hand-back.ts: the hand-back's next review spawns with the same grown budget.
- packages/delivery/src/delivery.ts: wires `review.budgetUsdPer1000Lines`/`budgetUsdCap` (defaults 2.5/10) into the command and the hand-back.
- packages/delivery/src/delivery-options.ts: the two options with defaults `BUDGET_SCALE`/`BUDGET_CAP` and their `usd` check, refused at config load.
- packages/core/src/host-jobs.ts: `Jobs.defaultBudgetUsd`, the core's `jobs.budgetUsd` after the config.
- packages/core/src/jobs.ts: the runner exposes `defaultBudgetUsd` from its limits.
- packages/core/src/plugin-host.ts: maps it onto each plugin's `host.jobs`.
- docs/plugin-api.md: the new host-table row and its "Changes since entry 51" entry (AR0788), merged after main's AR0786/AR0799 entries.
- packages/delivery/docs/commands/review.md: "The budget" section and the budget note on main's new usage line, beside main's "A content ticket" section.
- packages/delivery/docs/delivery.md: the two budget options on the Options list and in the load-refusal line.
- arthur.config.example.ts: the two options in the delivery block with their comment.
- packages/delivery/test/review-budget.test.ts: unit rows for growth, boundaries, cap, 0-default, cents rounding both ways, numstat parsing (binary and numeric-name paths) and the printed line; integration for small/grown/capped spawns, a non-default scale and cap through `delivery({ review: … })`, and the hand-back's same budget.
- packages/delivery/test/review-needed.test.ts: option-refusal rows for the new keys (negative, string, NaN, Infinity, null) and updated key lists.
- packages/delivery/test/hand-back.test.ts: `handBack` called with the new scale argument.
- packages/delivery/test/review-setup.ts: `load` takes delivery options; the worker helper also returns its worktree.
- packages/core/test/host.test.ts: pins `host.jobs.defaultBudgetUsd` to a non-default config value (3.5).
- test/structure.test.ts: line budgets at the merged tree's measured counts, core 7721 and delivery 2610.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2112/2185 passed.

## Left open

- Findings: none; no findings.md on this ticket.
