# AR0768 - Outcome

- Merged: 2026-12-12, `a598debe`
- Branch: arthur/2026-12-12-worker-d638d7b6
- Reviews: review-1.md PASS
- Cost: worker $1.35, reviews $0.29; review rounds 1

## What went in

- packages/manage/src/repeats.ts: `candidate` returns `a plan question always goes to the owner (AR-D603): no class answers it` for a shape of plan questions, before any other answer; its doc comment says why.
- packages/manage/docs/commands/repeats.md: the `Candidate:` list names the plan line first.
- packages/manage/test/repeats.test.ts: a plan shape gets the plan line and no class proposal, even when an approved class names every ask; a merge shape of the same size still gets its proposal.
- spec/features/AR0768-the-repeats-digest-stops-offering-a-class-for-plan-questions/findings.md: F1, the retro role and criteria still send a plan shape to a code default.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1927/1999 passed.

## Left open

- Deferred (client summary): F1. The retro role sends a plan shape to a code default
