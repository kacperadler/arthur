# AR0761 - Outcome

- Merged: 2026-12-08, `8711feb4`
- Branch: arthur/2026-12-08-worker-69713ad6
- Reviews: review-1.md PASS
- Cost: worker $1.67, reviews $0.64; review rounds 1

## What went in

- `packages/delivery/src/merge-reset.ts`: takes main's name and moves `refs/heads/<main>` from the merge commit by compare-and-swap. It moves the files and `ORIG_HEAD` only while HEAD is main, and otherwise says the checkout is no longer on main. A refusal names main's own commit and a rebase of main, and a deleted main gives git's own line.
- `packages/delivery/src/merge-command.ts`: passes main's name to `resetMerge`; its comment covers the case where the checkout is on another branch.
- `packages/delivery/test/merge-checks.test.ts`: expects the rebase to name `main` and the locked-ref line to name `refs/heads/main`. New tests: switching to a new branch or a detached HEAD during the checks (main back, checkout untouched, no reinstall); main moved and the checkout switched (the refusal names main's commit, and the named rebase moves main, not the other branch); main deleted during the checks.
- `packages/delivery/docs/commands/merge.md`: "When a check fails" now says the reset moves main's own branch, gives the line for a checkout that is no longer on main, adds `<main>` to the rebase command, and lists a deleted main among the refusals.
- `spec/features/AR0761-a-failed-check-s-reset-moves-the-checked-out-branch-not-main-and-still-says-main/findings.md`: new; F1, `merge-recovery.ts` still moves whatever branch HEAD points to.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1924/1996 passed.

## Left open

- Deferred (client summary): F1. The dead-merge recovery still moves whatever branch HEAD points to
