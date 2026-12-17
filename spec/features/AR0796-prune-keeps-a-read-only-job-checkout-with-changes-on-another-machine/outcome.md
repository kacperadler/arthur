# AR0796 - Outcome

- Merged: 2026-12-16, `0aa395f4`
- Branch: arthur/2026-12-16-worker-268205e3
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $3.62, reviews $0.82; review rounds 2

## What went in

- `packages/core/src/remote-job.ts`: `prune` removes a worktree there with `--force` only when the record's branch is empty and `git worktree list --porcelain` there shows it detached; otherwise Git still refuses one with changes.
- `packages/core/test/machine-control.test.ts`: tests that a read-only kind's dirty checkout there is removed and its record freed, and that a dirty worker whose record branch was emptied there, or which was detached by hand, is kept.
- `packages/core/docs/commands/remote-job.md`: the `prune` step describes the forced removal of a read-only kind's detached checkout and the edited-record case that never forces.
- `packages/core/docs/commands/prune.md`: the line for a job on another machine says a read-only kind's detached checkout there goes with `--force` and its changes.
- `test/structure.test.ts`: core line budget set to 7700, main's 7697 plus 3 for the check on another machine.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2016/2088 passed.

## Left open

- Deferred (client summary): F1. my last `npm run mutate` run left a test's wrapper (pid 941100) and fake agent (pid 941400) running under `/tmp/arthur-test-opVcwi` once its time limit cut it
