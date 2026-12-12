# AR0766 - Outcome

- Merged: 2026-12-12, `c9001aa0`
- Branch: arthur/2026-12-12-worker-7b5cf0c8
- Reviews: review-1.md PASS
- Cost: worker $1.22, reviews $0.33; review rounds 1

## What went in

- packages/manage/roles/coordinator/audit-ended.md: step 4 asks the owner, in the same turn, a `--kind plan` question with the `9 in 10 within` budget for every ticket left at `planning`, whether autopilot refused it or it was never tried
- packages/manage/docs/manage.md: the audit-ended summary names the same-turn plan question for each ticket left at `planning`
- packages/manage/evals/audit-autopilot/scenario.json: stubs `arthur stats budget` and `arthur decision ask`; expects the plan question for SH0017 with its $7.80 feat budget before the commit; fails a run that asks about the pre-approved SH0016
- packages/develop/test/scenarios.test.ts: the acted right audit turn asks about SH0017 after `arthur stats budget`; the wrong turn misses that ask, asks about SH0016, and its four expected failures are pinned
- spec/features/AR0766-an-audit-ticket-that-autopilot-refuses-is-put-to-the-owner-in-the-same-turn/findings.md: F1, the `manage/audit-autopilot` eval baseline predates the new expectation

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1926/1998 passed.

## Left open

- Deferred (client summary): F1. The eval baseline of manage/audit-autopilot predates its new expectation
