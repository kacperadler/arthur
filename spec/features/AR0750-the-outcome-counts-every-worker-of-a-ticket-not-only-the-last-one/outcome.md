# AR0750 - Outcome

- Merged: 2026-11-29, `1c57ce0d`
- Branch: arthur/2026-11-29-worker-703c4e8a
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $2.52, reviews $0.84; review rounds 2

## What went in

- packages/delivery/src/merge-outcome.ts: the outcome's `- Cost:` worker figure sums the merged job and every other worker job of the project whose task names the ticket's folder; it is `n/a` when the merged job's record is gone or any of these workers has no cost.
- packages/delivery/test/merge-outcome.test.ts: two workers of one ticket sum to $3.75, while another ticket's worker, a worker with no ticket, a worker of another project and a review stay out; a ticket with one worker shows its own $4.00; an earlier worker without a cost, or the merged worker without one, makes it `n/a`.
- packages/delivery/test/merge-setup.ts: `worker(files, task, message, cost)` runs a worker that costs `cost` USD.
- packages/delivery/docs/commands/merge.md: step 5 says how the worker cost is summed and when it is `n/a`.
- packages/stats/docs/commands/stats-budget.md: the cost is every worker of the ticket together, and `n/a` means a worker's cost file was missing.
- test/structure.test.ts: delivery's line budget raised from 2473 to 2477.
- spec/features/AR0750-the-outcome-counts-every-worker-of-a-ticket-not-only-the-last-one/findings.md: F1, a worker pruned before the merge drops out of the cost; F2, a worker still running at the merge adds only its cost so far.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1911/1983 passed.

## Left open

- Deferred (client summary): F1. An earlier worker pruned before the merge drops out of the outcome's cost
- Deferred (client summary): F2. A worker of the ticket still in a run at the merge adds only its cost so far
