# AR0893 - Outcome

- Merged: 2026-12-29, `4f60f3f1`
- Branch: arthur/2026-12-29-worker-bf155f77
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $2.74, reviews $1.27; review rounds 2

## What went in

- packages/core/src/git-config.ts: lets the branch keys `t3-merge-base`, `t3-merge-base-ref`, `gh-merge-base`, `t3-pull-request` and `t3tanstacksourcepull` through the config check; its comment names all five and who writes them.
- packages/core/test/git-config.test.ts: proves the five keys pass, in T3 Code's spelling, and that 18 other branch keys, near misses and `mergeOptions`, are refused.
- docs/deploy.md: names the five keys and who writes them in the allowed set of "Threat model".
- spec/features/AR0893-a-branch-base-that-t3-code-or-the-github-cli-notes-in-the-repository-config/findings.md: F1, the worktree guard's refusal of `git config` in a job's own scratch repository.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2507/2580 passed.

## Left open

- Deferred (client summary): F1. The worktree guard refuses `git config` in a job's own scratch repository as a write into the main checkout
