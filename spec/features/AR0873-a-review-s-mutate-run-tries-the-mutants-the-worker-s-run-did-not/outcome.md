# AR0873 - Outcome

- Merged: 2026-12-28, `fcaddb22`
- Branch: arthur/2026-12-28-worker-1d66a1c2
- Reviews: review-1.md PASS
- Cost: worker $2.75, reviews $0.61; review rounds 1

## What went in

- test/mutate.ts: in a review's job, takes the next `--max` mutants after the first `--max`, or the last `--max` where fewer are left, and prints the range.
- test/mutate.test.ts: tests a review's ranges, a resumed cut run, and that a worker's job and a run outside a job start at the first mutant.
- packages/delivery/roles/reviewer.md: tells the reviewer to read the worker's survivors from its final message, since a review's `mutate` may try other mutants.
- .agents/arthur/criteria/verify.md: step 3 says which mutants a review's `mutate` runs and where the worker's survivors are.
- README.md: says what `npm run mutate` takes in a review job.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2484/2557 passed.

## Left open

- Findings: none; no findings.md on this ticket.
