# AR0729 - Outcome

- Merged: 2026-12-28, `164a38b4`
- Branch: arthur/2026-12-26-worker-ecfc5748
- Reviews: review-1.md PASS
- Cost: worker $1.68, reviews $0.99; review rounds 1

## What went in

- `test/mutate.ts`: orders mutants by each hunk's newest commit in the branch's history, newest first, round-robin within one commit; delete-only hunks come last.
- `test/mutate.test.ts`: adds tests for newest-commit ordering and history order; the tests that rely on round-robin now put their changes in one commit.
- `.agents/arthur/criteria/verify.md`: says a capped run takes the newest commit's hunks first.
- `packages/delivery/docs/commands/review-needed.md`: no longer says 100 round-robin mutants reach every changed file; names Arthur's newest-first order.
- `spec/features/AR0729-mutate-tries-the-newest-commit-s-lines-first-so-a-fix-round-s-new-conditions-run/findings.md`: new, with F1 (per-hunk ranking gives no precedence inside a new file).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2464/2537 passed.

## Left open

- Deferred (client summary): F1. A fix in a file the branch added is not tried before that file's other lines
