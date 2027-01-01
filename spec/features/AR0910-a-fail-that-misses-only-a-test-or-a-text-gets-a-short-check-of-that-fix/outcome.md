# AR0910 - Outcome

- Merged: 2027-01-01, `f2c490a1`
- Branch: arthur/2027-01-01-worker-410b49ec
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $13.61, reviews $4.25; review rounds 2

## What went in

- .agents/arthur/criteria/review.md: in a short check, the reviewer runs the checks its role names
- .agents/arthur/criteria/verify.md: says which steps a short check replaces, and when a worker repeats `mutate`
- arthur.config.example.ts: shows `published` in the delivery piece
- docs/plugin-api.md: the review budget grows from the range judged; delivery also asks `delivery.alwaysReview`
- packages/core/roles/worker.md: `mutate` need not run again where the task handing back a FAIL says so
- packages/delivery/docs/commands/merge.md: describes `published` and its refusal
- packages/delivery/docs/commands/review-needed.md: no `mutate` line is asked for before a short check
- packages/delivery/docs/commands/review.md: new section "A short check", with the task, record, budget and hand-back lines updated
- packages/delivery/docs/delivery.md: describes the project's piece
- packages/delivery/roles/coordinator/review-failed.md: says whether a short check or the next review follows
- packages/delivery/roles/reviewer.md: the `Recheck:` line and how to do a short check
- packages/delivery/src/auto-merge.ts: the piece takes and checks `published`
- packages/delivery/src/checks-extension.ts: its reminder leaves out `mutate` while a `Recheck: fix` fix changes no code
- packages/delivery/src/delivery-options.ts: exports the glob list check
- packages/delivery/src/delivery.ts: reads `Follows:` and keeps it in the review's record
- packages/delivery/src/fix-diff.ts: new; decides whether a fix gets a short check, and why not
- packages/delivery/src/hand-back.ts: tells the worker what its fix may change, and budgets the next review by its range
- packages/delivery/src/review-command.ts: builds the short or full task, and asks no `mutate` before a short check
- packages/delivery/src/review-records.ts: reads the `Recheck:` line, and keeps the label and findings
- packages/delivery/src/review-wake.ts: fills in which review comes next
- packages/delivery/test/checks.test.ts: tests the reminder after a `Recheck: fix`
- packages/delivery/test/fix-diff.test.ts: new; tests the label, each diff rule and the piece
- packages/delivery/test/review-setup.ts: lets a test set the whole piece, and another project's listed first
- packages/delivery/test/review-wake.test.ts: tests the new placeholder
- packages/delivery/test/review.test.ts: tests the review's record, the wake's wording and the commit's length
- packages/delivery/test/short-check.test.ts: new; tests the task, the spawn check, the job's own project, a review without a verdict, the limit of 4, the merge and the hand-back
- spec/roadmap.md: entry 55 names the short check
- test/structure.test.ts: delivery's line budget is 2800

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2750/2823 passed.

## Left open

- Deferred (client summary): F1. A failed Git call reads as "nothing changed"
- Deferred (client summary): F2. Two file names can be confused
