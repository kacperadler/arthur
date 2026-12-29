# AR0830 - Outcome

- Merged: 2026-12-29, `3e51fc1d`
- Branch: arthur/2026-12-29-worker-b4319458
- Reviews: review-1.md PASS
- Cost: worker $6.55, reviews $1.15; review rounds 1

## What went in

- packages/core/src/job-cache.ts: new; copies the packages the worktree's lockfile names from the shared Bun and npm caches into the job's own, just before its install
- packages/core/src/job-install.ts: runs that copy before the install's command, in the same sandbox; the logged command and the failure reason keep the project's own command
- packages/core/src/wrapper.ts: removes the record's `cache` when a run ends as `ended`, and logs `cache kept: <why>` when it cannot
- packages/core/test/sandbox.test.ts: eight new tests for the copy, its edge cases and the cleaning; three older tests now read the job's cache while the job runs
- packages/core/docs/commands/spawn.md: says what is copied, what is not, and when the job's caches are removed
- docs/deploy.md: the threat model says a job's caches start as copies and that the shared ones stay unchanged
- test/structure.test.ts: the core's line budget goes from 7740 to 7800

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2507/2580 passed.

## Left open

- Findings: none; no findings.md on this ticket.
