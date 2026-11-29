# AR0752 - Outcome

- Merged: 2026-11-29, `bce8b0b9`
- Branch: arthur/2026-11-29-worker-a5fd6689
- Reviews: review-1.md PASS
- Cost: worker $1.40, reviews $0.42; review rounds 1

## What went in

- packages/orchestration/src/autopilot.ts: `AUTOPILOT_BUDGET` is 3, the same as `AUTOPILOT_CAP`, with a one-line comment giving the reason (AR0752).
- packages/orchestration/test/autopilot.test.ts: the default pre-approval asserts `budget $3 of the $3 cap` and `--budget 3`, and a configured `autopilot.budgetUsd` of 2 wins over the default.
- packages/orchestration/test/options.test.ts: the example options use `budgetUsd: 3`, and a lone `budgetMaxUsd: 2` is refused at start with `got 3`.
- packages/orchestration/docs/orchestration.md: `autopilot.budgetUsd` default is 3.
- packages/orchestration/docs/commands/coordinator.md: Options and Autopilot say `autopilot.budgetUsd` defaults to 3.
- packages/manage/roles/auditor.md: the autopilot default named for the `Budget` line is 3 USD.
- arthur.config.example.ts: the autopilot example and its comment show `budgetUsd: 3`, default 3.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1910/1982 passed.

## Left open

- Deferred (client summary): F1. a lone `autopilot.budgetMaxUsd` from 1 up to just under 3 now refuses the start, where before it started with $1
