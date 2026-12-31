# AR0908 - Outcome

- Merged: 2026-12-31, `acb65cc2`
- Branch: arthur/2026-12-31-worker-84c8f400
- Reviews: review-1.md PASS
- Cost: worker $4.81, reviews $1.17; review rounds 1

## What went in

- `packages/develop/src/eval-command.ts`: takes and checks `--thinking`, prints each scenario's cost and the total, and names runs without a cost.
- `packages/develop/src/eval-run.ts`: sums a run's cost from its `stream.jsonl` and saves the transcripts before scoring.
- `packages/develop/docs/commands/eval.md`: describes the cost, how to check it by hand, `--thinking` and its refusal.
- `packages/develop/test/eval.test.ts`: tests costs, runs without one, every thinking level and the refusals, with a fake agent that repeats costs as omp does.
- `packages/develop/test/scenarios.test.ts`: expects the cost in each scenario's line and in the `passed` line, beside AR0923's rows and checks.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2631/2704 passed.

## Left open

- Deferred (client summary): F1. The paid check on a real scenario is still open
