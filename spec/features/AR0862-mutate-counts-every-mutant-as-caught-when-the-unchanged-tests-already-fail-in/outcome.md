# AR0862 - Outcome

- Merged: 2026-12-25, `48843846`
- Branch: arthur/2026-12-24-worker-88769e7c
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $3.32, reviews $2.09; review rounds 2

## What went in

- README.md: says `npm run mutate` exits 2, naming the failing files and giving no count, when the tests that would catch a mutant fail without it.
- test/mutate.ts: runs the catching tests on the unchanged tree before counting a mutant caught, refuses when they fail, lets test runs link and rename across folders, and drops `NODE_OPTIONS`' test reporters from them.
- test/mutate.test.ts: covers the refusal, once per file, the deadline, the same scope and TMPDIR, links inside a sandbox and `NODE_OPTIONS`' reporters; fixtures that always failed now fail only on a mutant.
- spec/features/AR0862-mutate-counts-every-mutant-as-caught-when-the-unchanged-tests-already-fail-in/findings.md: new, holds F1.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2374/2447 passed.

## Left open

- Deferred (client summary): F1. State a mutant's test run leaves behind can still make later mutants count as caught
