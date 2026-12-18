# AR0788 - Review 3

- Job: 2026-12-17-review-640af709
- Branch: arthur/2026-12-14-worker-341bf68d
- Commit reviewed: 647ff78ba2bab614ecd27bc9ae9a6060bbdeecc9
- Verdict: FAIL

## Final message

The branch can't merge as it is. `git merge-tree --write-tree main HEAD` hits five content conflicts with main. Both earlier FAIL findings are fixed, and the 6 mutate survivors change no behaviour.

## Findings

1. **Merge with main is not clean** (tip `647ff78b` against main `4c9f12bf`, merge base `d49a6661`). The command exited 1 with `CONFLICT (content)` in these files:
   - `packages/delivery/src/review-command.ts`: main's AR0801 (`1cba5742`) added `ignoreRestart: args.includes("--ignore-restart")` to the same `host.jobs.spawn({ kind: "review", ... })` line where the branch adds `budgetUsd`. The resolution has to keep both, or one fix is lost.
   - `test/structure.test.ts`: main is at core 7716 and delivery 2558, the branch at core 7692 and delivery 2563. The budgets have to be counted again on the merged tree. The raises in the worker's message ("core 7687 → 7692, delivery 2511 → 2563") are out of date.
   - `packages/delivery/src/delivery.ts`, `packages/delivery/docs/commands/review.md`, `docs/plugin-api.md`: main and the branch both change the same hunks.

   The worker needs to merge main into the branch, resolve these, and rerun check, test and mutate on the new tip.

## Earlier FAIL findings: both fixed

- **Configured scale and cap.** I changed `delivery.ts:52` to `const scale = { scale: BUDGET_SCALE, cap: BUDGET_CAP };`. `review-budget.test.ts` then failed (`expected: '4'`). Restored with `git checkout`.
- **Cents rounding.** I changed `review-budget.ts:19` to `Math.min(cap, (lines * scale) / 1000)`. `review-budget.test.ts` then failed (`expected: 5.35`). Restored with `git checkout`.

## The 6 survivors

I didn't run `npm run mutate` myself; I read the code at each survivor's line.
- **`delivery.ts:40`:** only the type annotation on `options` changes. It is erased at runtime, so it has no effect.
- **4 × `delivery-options.ts:35`:** the mutants change numbers in the `about` help text, not any value the code computes with.
- **`delivery-options.ts:28`, dropping `typeof value === "number"`:** equivalent mutant. `Number.isFinite` is false for every value that isn't a number, so `value >= 0` only ever runs on finite numbers.

## Notes

None.

## Checks

- `git merge-tree --write-tree main HEAD` on `647ff78b`: exit 1, 5 conflicts.
- `node --import @arthur/core/testing --test packages/delivery/test/review-budget.test.ts`:
  - Unmutated: 6 tests, 6 pass, 0 fail.
  - `delivery.ts:52` changed to ignore the options: fails (`expected: '4'`).
  - `review-budget.ts:19` without rounding: fails (`expected: 5.35`).
  - Both files restored; `git status --short` is empty.
- Not run, as you asked: `npm run check`, `npm test`, `npm run mutate`.

FAIL