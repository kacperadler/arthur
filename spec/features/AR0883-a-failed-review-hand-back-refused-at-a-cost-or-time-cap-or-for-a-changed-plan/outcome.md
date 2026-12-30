# AR0883 - Outcome

- Merged: 2026-12-30, `dd847200`
- Branch: arthur/2026-12-29-worker-439bf9c2
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $10.00, reviews $2.27; review rounds 2

## What went in

- docs/plugin-api.md: lists the provided name `refusal.lasting` and its AR0883 change entry, beside main's AR0888 entry.
- packages/delivery/docs/commands/review.md: "Hand-back" says which refusals keep the step and which end it, and how delivery tells them apart.
- packages/delivery/roles/coordinator/review-failed.md: says the hand-back also ends, and you are told why, at a money or time cap or for a plan no longer approved.
- packages/delivery/src/hand-back.ts: ends the hand-back and tells the worker's owner when a plugin answers `refusal.lasting` for the refusal; the header says so.
- packages/delivery/test/hand-back.test.ts: tests the refusals that end a hand-back at each step, the three that keep it, and one by the core.
- packages/delivery/test/review.test.ts: expects the new text of the FAIL wake.
- packages/orchestration/docs/commands/plan.md: says no wait lifts the plan refusals and that a hand-back ends on one.
- packages/orchestration/src/plans.ts: remembers its plan and pre-approved-budget refusals and provides `refusal.lasting`.
- packages/orchestration/test/plans.test.ts: tests `refusal.lasting` for a changed plan, a missing `Plan:` line and `maxAgents`.
- packages/resources/docs/resources.md: says no wait lifts a cap refusal and that a hand-back ends on it.
- packages/resources/src/feature-guard.ts: remembers its refusals at a money or time cap and answers whether a reason is one.
- packages/resources/src/resources.ts: provides `refusal.lasting` from the feature guard.
- packages/resources/test/feature-caps.test.ts: tests `refusal.lasting` at the money and time caps.
- packages/resources/test/resources.test.ts: lists `refusal.lasting` among the provided names.
- packages/resources/test/room.test.ts: tests that a refusal for room is not a lasting one.
- spec/features/AR0883-a-failed-review-hand-back-refused-at-a-cost-or-time-cap-or-for-a-changed-plan/findings.md: holds F1.
- spec/roadmap.md: entry 55's Done means names the refusals that end a hand-back.
- test/hand-back-refusals.test.ts: tests the hand-back with the real delivery, resources and orchestration plugins together.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2548/2621 passed.

## Left open

- Deferred (client summary): F1. A job that has not written its cost yet can put its ticket at the money cap for a moment
