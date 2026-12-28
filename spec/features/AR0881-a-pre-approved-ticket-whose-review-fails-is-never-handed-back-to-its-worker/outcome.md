# AR0881 - Outcome

- Merged: 2026-12-28, `dd7b155d`
- Branch: arthur/2026-12-28-worker-55f30bb3
- Reviews: review-1.md PASS
- Cost: worker $2.20, reviews $1.23; review rounds 1

## What went in

- docs/plugin-api.md: lists the provided name `ticket.preApproved` and its AR0881 change entry.
- packages/delivery/docs/commands/review.md: "Hand-back" says the pre-approved budget rule and what ends the hand-back.
- packages/delivery/roles/coordinator/review-failed.md: the FAIL wake says a pre-approved ticket keeps its pre-approved budget, and that a spent one ends the hand-back.
- packages/delivery/src/hand-back.ts: a continue gets the held pre-approved budget as its total; a `$0` one ends the hand-back.
- packages/delivery/test/hand-back.test.ts: tests the held budget at both continues, spent and `$0` budgets, budgets of 0, and cost plus budget.
- packages/delivery/test/review.test.ts: expects the new FAIL wake text.
- packages/orchestration/docs/commands/coordinator.md: "Autopilot" says delivery's hand-back asks `ticket.preApproved`.
- packages/orchestration/src/plans.ts: provides `ticket.preApproved` (the lowest held budget of the worker's tickets), shared with the spawn check.
- packages/orchestration/test/plans.test.ts: tests the answered budget and a `$1` spawn under the cap.
- spec/features/AR0881-a-pre-approved-ticket-whose-review-fails-is-never-handed-back-to-its-worker/findings.md: finding F1, open.
- spec/roadmap.md: entry 55 names the pre-approved budget rule.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2483/2556 passed.

## Left open

- Deferred (client summary): F1. A hand-back orchestration refuses for a Plan line still waits without a word
