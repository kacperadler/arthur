# AR0788 - A review of a large branch runs out of its fixed budget before its verdict

```json
{
  "id": "AR0788",
  "title": "A review of a large branch runs out of its fixed budget before its verdict",
  "date": "2026-12-14"
}
```

## Description

`arthur review` and delivery's hand-back after a FAIL start a review with no budget of their own, so it gets the core's `jobs.budgetUsd` ($2 in the owner's config) whatever the size of the branch. On a large branch (about 30 files) the review reached $2 twice in one day with no verdict, and the project's agent had to start a third by hand with `arthur spawn --kind review --budget 6`. After this ticket a review's budget grows with the branch's diff, so a large branch gets a verdict on the first try.

## Goal

Evidence (2026-12-14): two reviews of one 30-file branch ended `limit: budget` at $2.03 with no verdict; the third was spawned by hand at $6. `packages/delivery/src/review-command.ts:31` and `packages/delivery/src/hand-back.ts:87` spawn `kind: "review"` with no `budgetUsd`.

- Kind: feat

## Done means

- A review's budget is the core default for a small diff and grows with the branch's diff against main (lines changed), up to a cap; the scale and the cap are delivery options with defaults, documented in `arthur review --help`. The worker proposes the defaults from the merged reviews' costs (`arthur stats`), and the owner confirms them at review.
- `arthur review` prints the budget it gave and why (`budget $5.00 for 2140 changed lines`).
- The hand-back after a FAIL uses the same budget.
- Tests: a small diff keeps the default; a large one gets more; the cap holds; a bad option is refused at config load.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/delivery/src/review-command.ts`, `packages/delivery/src/hand-back.ts`, delivery's options, their tests and docs.

Out:
- Other kinds' budgets.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0788, a review budget grows with the branch diff, budget $13.62; the owner: "AR-D807 1, AR-D808 1, AR-D805 1, AR-D806 1, AR-D809 1, AR-D810 1, AR-D811 1, AR-D812 1" (AR-D809)
- 2026-12-14: AR0788 total budget raised to $22: it finishes the docs, commits, runs check, test and mutate on its tip and goes to review; the owner: "AR-D813 1, AR-D814 1" (AR-D813)
- 2026-12-16: AR0788 total budget raised to $26: it commits its review-budget change, runs check, test and mutate on its tip and goes to review; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D820)
- 2026-12-16: AR0788 total budget raised to $34: it commits its review-budget change, runs check, test and mutate on its tip and goes to review; the owner: "AR-D836 1, AR-D835 1, AR-D834 1" (AR-D836)
- 2026-12-16: AR0788 total budget raised to $42: it reruns check, test and mutate on its tip and goes to review; the owner: "AR-D847 1, AR-D845 1, AR-D841 1, AR-D840 1, AR-D839 1, AR-D842 1" (AR-D841)
- 2026-12-17: Line budgets raised for AR0788: core 7716 → 7721 (+5, jobs.defaultBudgetUsd), delivery 2558 → 2610 (+52, review-budget.ts and its wiring); measured by test/structure.ts on the merged tree.
