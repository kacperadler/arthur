# AR0874 - Outcome

- Merged: 2026-12-27, `efe55c55`
- Branch: arthur/2026-12-26-worker-236e748e
- Reviews: review-1.md PASS
- Cost: worker $1.32, reviews $0.87; review rounds 1

## What went in

- packages/delivery/src/merge-checks.ts: a `npm test` that failed with its counts is run once more; a passing second run keeps the merge and its result names both runs.
- packages/delivery/docs/commands/merge.md: "Checks on main" describes the second run, what is never repeated, and the risk of an unstable test getting in.
- packages/delivery/test/merge-steps.test.ts: tests the second run through `arthur merge` and as a table of cases; asserts two runs on a repeated failure and one on a time-limit kill.
- spec/roadmap.md: entry 54 says a failed `npm test` with counts is run once more before main is reset.
- test/structure.test.ts: delivery's line budget goes from 2658 to 2666.
- spec/features/AR0874-a-merge-runs-a-failed-npm-test-once-more-before-it-is-undone/findings.md: F1, the needless second run after a failed `npm run check`, open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2458/2531 passed.

## Left open

- Deferred (client summary): F1. A merge whose `npm run check` failed still runs a failed `npm test` once more
