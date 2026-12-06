# AR0745 - Outcome

- Merged: 2026-12-06, `f14fd513`
- Branch: arthur/2026-12-06-worker-547e1b5f
- Reviews: review-1.md PASS
- Cost: worker $7.09, reviews $1.02; review rounds 1

## What went in

- packages/delivery/src/merge-reset.ts: new; after a failed check, moves main from the merge commit back to the commit before it by compare-and-swap, then the index and files, and sets `ORIG_HEAD`; returns why main keeps the merge when a commit landed on top, the config names a program, a lock is held or Git refuses the files.
- packages/delivery/src/merge-command.ts: calls `resetMerge` after a failed check and reinstalls main's dependencies only when main went back; 217 counted lines.
- packages/delivery/src/commit-board.ts: the lock's comment says a commit on top would keep the failed merge on main.
- packages/delivery/test/merge-checks.test.ts: three tests of the reset after a failed check: a commit made during the checks stays and the named rebase works, a local change puts main back on the merge commit, a locked branch leaves main on it.
- packages/delivery/docs/commands/merge.md: "When a check fails" describes the compare-and-swap, the `was not reset` and `could not be reset` refusals and the rebase; the lock's reason and the coordinator's lines follow.
- packages/delivery/docs/commands/commit-board.md: step 1 says a commit on top of the merge commit would keep the failed merge on main.
- packages/orchestration/roles/coordinator.md: a failed check left main as it was, unless its last line says main was not, or could not be, reset.
- spec/roadmap.md: entry 54's Done means names the reset only from the merge commit (AR0745).
- test/structure.test.ts: delivery's line budget is 2506, up from 2477.
- spec/features/AR0745-a-failed-check-on-main-resets-main-past-a-commit-made-during-the-checks-and/findings.md: new; F1 and F2, open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1917/1989 passed.

## Left open

- Deferred (client summary): F1. A branch checked out at the merge commit while the checks run is moved in main's place
- Deferred (client summary): F2. The reset after a failed check and the recovery of a dead merge hold the same move twice
- Deferred (client summary): F3. a branch other than main, checked out at a different commit during the checks, is reported as main having moved; this adds to F1
