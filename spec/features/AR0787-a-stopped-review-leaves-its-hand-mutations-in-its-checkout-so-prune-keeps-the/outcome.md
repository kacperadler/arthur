# AR0787 - Outcome

- Merged: 2026-12-15, `fe63b36b`
- Branch: arthur/2026-12-14-worker-0d414b04
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $11.84, reviews $0.68; review rounds 2

## What went in

- `packages/core/src/job-records.ts`: `prune` removes a read-only kind's worktree with `--force` only when the record's `branch` is empty and `git worktree list --porcelain` shows the checkout detached - Git's own answer, never the record's; a worker's dirty worktree stays, and the planted config check still runs first.
- `packages/core/test/job-records.test.ts`: tests: a dirty ended review's checkout is removed and its record freed; a dirty worker's is kept; a planted `filter.x.clean` keeps both before any removal; a record with `branch` emptied, the `branch` file deleted, `kind` forged or the worktree detached by hand never forces.
- `packages/core/test/testing.test.ts`: the fake host's review prune now expects its worktree removed and record deleted, its untracked `REVIEW` file with it.
- `packages/core/docs/commands/prune.md`: says a read-only kind's worktree is removed with `--force` only when Git shows the checkout detached, and that a record edited to an empty `branch` never forces.
- `test/structure.test.ts`: core line budget 7687 → 7692, for the Git-side detached check.
- `spec/features/AR0787-a-stopped-review-leaves-its-hand-mutations-in-its-checkout-so-prune-keeps-the/findings.md`: F1 (remote `remote-job prune` path still keeps a read-only kind's dirty checkout; fix the same Git-decided way), F2 (`job-records.ts` yellow at 203 lines; split `prune` out).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1982/2054 passed.

## Left open

- Deferred (client summary): F1. A read-only kind's dirty checkout on another machine is still kept
- Deferred (client summary): F2. job-records.ts is yellow (203 lines) with an obvious split
- Deferred (client summary): F3. Two edits together still force the removal
