# AR0809 - Outcome

- Merged: 2026-12-18, `b8f797a8`
- Branch: arthur/2026-12-18-worker-b9af9acb
- Reviews: review-1.md PASS
- Cost: worker $4.67, reviews $0.90; review rounds 1

## What went in

- packages/delivery/src/review-command.ts: `branchOf` runs `git merge-tree --write-tree --name-only HEAD <tip>` without reading replacements and returns `conflicts` (`arthur/<id> conflicts with main in <files>; merge main into it first`) when it exits 1; `untested` returns that gap before the checks' gaps, and `reviewTask` passes it, so `arthur review` refuses with it.
- packages/delivery/src/review-needed.ts: refuses a branch that conflicts with main with that line, before `merge.check` and every rule.
- packages/delivery/src/hand-back.ts: comment only; the hand-back's `untested` call now carries the conflict gap, so a conflicting tip resumes the worker to merge main instead of starting a review.
- packages/delivery/test/review.test.ts: `arthur review` and a spawned review task are refused on a conflicting branch with no job record, also with main's tip replaced under refs/replace and `core.useReplaceRefs` on; after the branch merges main, the review starts.
- packages/delivery/test/review-needed.test.ts: a conflicting all-docs branch is refused before `merge.check` and the rules, with nothing kept or moved; a change elsewhere on main is no conflict; after merging main the rules decide.
- packages/delivery/test/hand-back.test.ts: a FAIL hand-back on a conflicting tip continues the worker once with the conflict line and starts no review; after the worker merges main, its next end starts the review at the new tip.
- packages/delivery/docs/commands/review.md: the conflict refusal under "Refused", and the hand-back step that continues the worker for it.
- packages/delivery/docs/commands/review-needed.md: the conflict refusal under "Refused", asked before `merge.check` and the rules.
- test/structure.test.ts: delivery's line budget goes from 2651 to 2658.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2120/2193 passed.

## Left open

- Deferred (client summary): F1. merge-tree failure counts as "no conflict"
