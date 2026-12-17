# AR0742 - Outcome

- Merged: 2026-12-17, `600af50a`
- Branch: arthur/2026-12-17-worker-462b90f4
- Reviews: review-1.md PASS
- Cost: worker $3.66, reviews $0.87; review rounds 1

## What went in

- test/mutate.ts: clearing a test run's TMPDIR first SIGKILLs, in one pass over `/proc`, every process that works in it or names it in its arguments, with the match and the kill on one line so no single mutant widens the kill. The header comment says so.
- test/mutate.test.ts: the blocking test fixture also starts two detached processes (one naming its TMPDIR, one working there). The deadline-cut and signal tests assert both are gone and that a detached process outside the TMPDIR still runs.
- spec/features/AR0742-npm-run-mutate-leaves-test-jobs-wrapper-and-agent-processes-running-under-tmp/findings.md: F1, mutants of process-killing code run unconfined on the host; F2, the single-pass sweep misses a process forked during it.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2105/2178 passed.

## Left open

- Deferred (client summary): F1. A mutant of any code that signals processes runs on the host and can kill every process of the user
- Deferred (client summary): F2. The sweep of a test run's TMPDIR misses a process forked between its `/proc` scan and its kills
- Deferred (client summary): F3. adds to F1 (`stopLeft` is safe only against mutate's current mutation types)
