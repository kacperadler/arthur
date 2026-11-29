# AR0754 - Outcome

- Merged: 2026-11-29, `42463dc4`
- Branch: arthur/2026-11-29-worker-1850edc1
- Reviews: review-1.md PASS
- Cost: worker $3.43, reviews $0.45; review rounds 1

## What went in

- packages/core/test/scope.test.ts: the memory-kill test at the joint slice's cap waits for the hog's start, the hog's end and the job's end, each up to 20 s. A wait that runs out fails with the slice's `memory.events`, whether the hog and the wrapper still run, and the job's log.
- spec/features/AR0754-the-memory-kill-test-at-scope-test-ts-536-waits-a-fixed-20-s-on-ci-and-fails-one/findings.md: new file with F1 (the real npm's SIGTERM failure in the fake-npm test) and F2 (systemd SIGKILLs a stopping scope's wrapper at a second out-of-memory kill), both open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1911/1983 passed.

## Left open

- Deferred (client summary): F1. Real npm can die of the SIGTERM the fake-npm test sends, its script never signalled
- Deferred (client summary): F2. A second out-of-memory kill in a capless job's scope while it stops makes systemd SIGKILL the wrapper
- Deferred (client summary): F3. the test still fails on CI if F2 is the cause
