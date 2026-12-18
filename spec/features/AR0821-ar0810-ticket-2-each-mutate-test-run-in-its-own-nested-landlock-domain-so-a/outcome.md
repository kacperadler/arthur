# AR0821 - Outcome

- Merged: 2026-12-18, `a0068229`
- Branch: arthur/2026-12-18-worker-c33ab9d6
- Reviews: review-1.md PASS
- Cost: worker $3.43, reviews $0.70; review rounds 1

## What went in

- `test/mutate.ts`: starts each test run through a `python3 -I` script that, on Landlock ABI 6 or later, puts the run in its own domain scoping signals, nested in the job's; stops with exit 2 when the kernel rejects that domain; the comments at the top and at `stopLeft` say the nested domain bounds a mutant.
- `test/mutate.test.ts`: tests that a mutant's signal to an outside process is refused and counted as caught, that the scope follows the ABI (6 scoped, 5 not) through a fake `python3`, and that a rejected domain stops mutate before any test runs; the clear test kills its mutate when it ends.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2136/2209 passed.

## Left open

- Deferred (client summary): F1. any failure of the scope script other than the exit-125 path still counts every mutant as caught
- Deferred (client summary): F2. the new domain scopes signals only, as the ticket asks
