# AR0881 - Review 1

- Job: 2026-12-28-review-d42b058a
- Branch: arthur/2026-12-28-worker-55f30bb3
- Commit reviewed: 563853f0c11508a2ad7cdd0653aed3646bec67a4
- Verdict: PASS

## Final message

No findings block the merge: the diff does what the ticket asks, and every Done means point holds.

- **1, cost below the held budget:** `resume` in `packages/delivery/src/hand-back.ts` passes the pre-approved budget as the total. With `hand-back.ts` put back to the base, both new hand-back tests fail.
- **2, budget spent:** the core refuses the continue, the hand-back ends, and the owner gets `stopped: ... its cost $3.0000 reached the budget of $3`.
- **3, approved afterwards or never pre-approved:** the total is still cost plus budget, and both cases are tested.
- **4, the other continue** (checks not run, or a conflict with main): it goes through the same `resume`, tested on a tip that conflicts with main.
- **5, refusals that keep the step:** the code that sorts refusals is unchanged.
- **6, docs:** `review.md`, "Hand-back", states the budget rule and what ends the hand-back. My searches for the hand-back and budget wording found no line left stale.
- **7, checks:** check and test pass. Mutate leaves four survivors that change no behaviour (first note below).

The boundary holds: delivery asks through `host.collect` and imports nothing from orchestration. The final message gives its reason for the edits outside Scope (`review-failed.md`, roadmap entry 55).

## Notes

- (minor) packages/orchestration/src/plans.ts:76: four equivalent mutants keep `npm run mutate` at exit code 1. Three are on this line, moved from the base, where `FEATURE` always sets both of its groups. The fourth, at line 66, only restores two unused locals.
- (minor) packages/delivery/src/hand-back.ts:153: the spent-budget message gives advice that is refused. It says `give one above $3`, but orchestration refuses more than `$3` until the owner approves. The worker's final message says so too, and the ticket asks for the refusal's own words.

## Checks

All ran on `563853f0`. Every mutation and throwaway file was removed, and the tree is clean.

- **`npm run check && npm test`:** passed. 2549 tests, 2483 pass, 0 fail, 66 skipped, the same counts the worker reported. No file this branch touches is in the yellow or red size zone.
- **`npm run mutate`:** the first run was cut by time at 30 of 76, so I resumed it. Final result: 76 mutants, 72 caught, 4 survived, exit code 1.
- **Mutations by hand:** each made at least one test fail.
  - `hand-back.ts` put back to the base: 2 tests fail.
  - The `$0` refusal removed: 1 fails.
  - The held budget used only when it is below cost plus budget: 1 fails.
  - `Math.min` changed to `Math.max` in `ticket.preApproved`: 1 fails.
  - `budgetUsd <= held` changed to `<` in `overBudget`: 1 fails.
- **Real `plans` provider with the real hand-back** (throwaway test on the fake host, `$3` pre-approved): 3 of 3 pass.
  - `$1.6` spent: continued with a budget of 3 and no message.
  - `$3` spent: the hand-back ended and the owner got one message.
  - `$1.6` spent, then approved by the owner: continued with 3.6.
  - An earlier run of this test failed one row because my `<` mutation was in place at the same time. The rerun on a clean tree passed.
- **Not run:** the two `--help` commands the worker reports.

PASS