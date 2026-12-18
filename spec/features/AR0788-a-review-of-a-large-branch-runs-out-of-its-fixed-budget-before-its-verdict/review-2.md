# AR0788 - Review 2

- Job: 2026-12-17-review-2eb55ee9
- Branch: arthur/2026-12-14-worker-341bf68d
- Commit reviewed: 38f3d722f3e8dcd9f84a7dad218beeeba9d032fa
- Verdict: FAIL

## Final message

The branch fails review. The round-1 finding is fixed, and check and test pass on the tip. But no test checks that the two new delivery options affect the budget at all.

## Findings

1. **`packages/delivery/src/delivery.ts:52`: no test checks that the configured scale and cap are used.** I changed the line to `const scale = { scale: BUDGET_SCALE, cap: BUDGET_CAP }`, which ignores `options.review?.budgetUsdPer1000Lines` and `options.review?.budgetUsdCap`. Delivery's whole suite still passed: 185 tests, 183 pass, 0 fail. The ticket's Done means says "the scale and the cap are delivery options with defaults". Today an owner's `budgetUsdCap: 4` could be silently dropped and nothing would catch it. Every integration row in `review-budget.test.ts` uses the defaults, and the unit rows call `grownBudget` directly. The review criteria count a mutation of a key behavior that the tests do not catch as a FAIL. Needed: one `arthur review` or hand-back row with a non-default scale or cap set through `delivery({ review: … })`.
2. **`packages/delivery/src/review-budget.ts:19`: the documented rounding to cents is not tested.** I changed `Math.round((lines * scale) / 10) / 100` to `(lines * scale) / 1000`, and all 5 tests in `review-budget.test.ts` still passed. Every row's line count (800, 804, 2140, 6140, 10000) times 2.5 already comes out in whole cents, so the rounding never does anything. `Math.ceil` and `Math.floor` would survive for the same reason. The ticket promises "rounded to cents" (`review.md`, "The budget"), so a row like 2141 lines → `5.35` is needed.

## Risks you asked about
- **Round-1 finding:** fixed. `packages/delivery/docs/delivery.md` lines 12–13 list both options, and the load-refusal line names them.
- **0 lines, the cap, scale 0, default 0, a cap under the default:** tested in `review-budget.test.ts:19-27`. Exactly 800 lines stays at the default because of `grown > usd`.
- **Bad option values:** NaN, Infinity, -1, `"2.5"` and `null` are refused at config load, and 0 and 7.5 are accepted (`review-needed.test.ts`).
- **An explicit `--budget`:** still wins. `arthur review` has no `--budget` flag. `arthur spawn --kind review --budget N` goes through core `spawnLimits`, where the request's budget comes first, and delivery does not touch that path.
- **The new host API member:** `jobs.defaultBudgetUsd` is in the host table of `docs/plugin-api.md` and in its "Changes since entry 51" list. `host.test.ts` checks it against a configured 3.5.

## Notes
- (minor) `packages/delivery/src/review-command.ts:34`: `arthur spawn --kind review '<task>'` with no `--budget` still gets the plain core default, not the grown one. The ticket only names `arthur review` and the hand-back, so this matches it.
- (minor) The worker's 6 mutate survivors check out: the type-only hunk and the help-text numbers are cosmetic, and dropping `typeof value === "number"` changes nothing because `Number.isFinite` already rejects every non-number.

## Checks (tip `38f3d722`)
- `npm run mutate`: `mutate: 11 mutants, 10 caught, 1 survived; 72 not run (time)` after 1500 s. The one survivor was `delivery.ts:40: hunk reverted to the base`, which only changes a type. I did not rerun it to completion and used the two hand mutations above for the key behaviors instead.
- Hand mutation, rounding removed in `review-budget.ts:19`: 5 pass, 0 fail, so it survived. Restored with `git checkout`.
- Hand mutation, options ignored in `delivery.ts:52`, all delivery tests: 185 tests, 183 pass, 0 fail, so it survived. Restored with `git checkout`.
- `npm run check`: passed (tsc, no errors).
- `npm test`: 2057 tests, 1992 pass, 0 fail, 65 skipped. This matches the worker's numbers.

FAIL