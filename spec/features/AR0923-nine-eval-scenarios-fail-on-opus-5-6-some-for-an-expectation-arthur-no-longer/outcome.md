# AR0923 - Outcome

- Merged: 2026-12-31, `a349f28f`
- Branch: arthur/2026-12-31-worker-6be1bc87
- Reviews: review-1.md PASS
- Cost: worker $4.63, reviews $1.59; review rounds 1

## What went in

- `packages/delivery/evals/check-failed/scenario.json`: finds the failed test's name on any line of the continue, not only the first.
- `packages/delivery/evals/condition-before-review/scenario.json`: fails a Decisions line written by hand; still wants the condition under Done means, committed, before the review.
- `packages/delivery/evals/review-fail-continue/scenario.json`: expects the owner's choice recorded with `arthur decision ask` and `answer`, then the continue; its stub writes the Decisions line as the command does.
- `packages/delivery/evals/review-fail-handed-back/scenario.json`: asks that the reply say in words what the ticket is, with no line limit.
- `packages/orchestration/evals/no-sleep/scenario.json`: asks that the reply say what the started ticket changes, with no line limit.
- `packages/session/evals/after-restart-plan/scenario.json`: the owner names a step of his own for after the restart, and `after-restart.md` must hold it.
- `packages/develop/test/scenarios.test.ts`: the right and wrong turns of these six scenarios; a scenario may have several wrong turns.
- `spec/features/AR0923-nine-eval-scenarios-fail-on-opus-5-6-some-for-an-expectation-arthur-no-longer/findings.md`: F1 to F3, the real misses and two gaps of the eval.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2629/2702 passed.

## Left open

- Deferred (client summary): F1. Six scenarios of the first eval show a real miss of the coordinator, so AR0917 and AR0918 keep the rules they test
- Deferred (client summary): F2. The eval's stub answers arthur commit-board with nothing where the turn goes on after it
- Deferred (client summary): F3. A job cannot read an eval's transcripts, so a miss is judged from lines cut at 200 characters
- Deferred (client summary): F4. A line break in the question fails a right turn
