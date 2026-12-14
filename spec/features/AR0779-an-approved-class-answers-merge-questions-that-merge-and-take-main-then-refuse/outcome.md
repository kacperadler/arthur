# AR0779 - Outcome

- Merged: 2026-12-14, `4e6f8eb1`
- Branch: arthur/2026-12-14-worker-56c23f30
- Reviews: review-1.md PASS
- Cost: worker $10.60, reviews $0.29; review rounds 1

## What went in

- `packages/orchestration/src/decision-classes.ts`: `byPolicy` returns no match for plan and merge questions; header and comments say so.
- `packages/orchestration/src/decision-class.ts`: `propose` refuses `--kind plan` and `--kind merge`, naming AR-D603 and AR0779.
- `packages/orchestration/src/decision-writes.ts`: `ask`'s comment names the merge exclusion.
- `packages/orchestration/docs/commands/decision.md`: merge kind, Classes and Refused sections say merge and plan questions take no class and the kinds a class may be.
- `packages/orchestration/roles/coordinator.md`: the class-propose guidance excludes plan and merge kinds.
- `packages/orchestration/test/decisions.test.ts`: tests the propose refusals per kind, and that plan and merge asks stay open with an approved class of their kind listed as recorded.
- `packages/orchestration/test/decision-use.test.ts`: the by-policy merge decision refusal test seeds a pre-AR0779 log by hand instead of proposing a merge class.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1964/2036 passed.

## Left open

- Findings: none; no findings.md on this ticket.
