# AR0788 - Review 1

- Job: 2026-12-16-review-26927a07
- Branch: arthur/2026-12-14-worker-341bf68d
- Commit reviewed: 41d57e270ae37a91ba4a8d190bc13d47fa6d78c6
- Verdict: FAIL

## Final message

The branch fails on one finding: delivery's own options page was not updated for the two new options. The budget logic itself is correct and tested.

## Findings

1. **`packages/delivery/docs/delivery.md:11-14`: the options page leaves out both new options.** Its `## Options` list still names only `review.alwaysReview` and `merge.stepSeconds`. Line 14 lists what refuses the load and still says only "an unknown option or key, a pattern that is empty or starts with `/`, or a `stepSeconds` that is no whole number". The branch adds `review.budgetUsdPer1000Lines` and `review.budgetUsdCap`, each refused at load when it is not a finite number of 0 or more. The ticket's Scope In covers "delivery's options, their tests and docs", and the review criteria fail a branch when a doc line still describes what the branch changed. `review.md` and `arthur.config.example.ts` were updated; this page was not.

## Your questions

**Budget formula** (`review-budget.ts:16-19`): it is correct.
- **Formula and default:** the budget is `min(cap, round(lines × scale / 10) / 100)`. It is passed only when the core default is above 0 and the grown value is strictly above that default; otherwise `undefined` goes to the spawn and the core default holds.
- **Edge cases:** a cap at or under the default, a scale of 0, and a default of 0 all keep the default.
- **Tests cover the edges:**
  - 800 lines gives `undefined` (exactly the $2 default), so a `>`→`>=` mutation is caught.
  - 804 lines gives 2.01.
  - A default of 0 gives `undefined`, which catches removing `usd > 0`.
- **Kind budgets:** the review kind has no budget of its own (`delivery.ts:62`), so passing `budgetUsd` overrides no kind budget.

**Line count** (`changedLines`):
- **How it counts:** `split("\t", 2)` reads only the two count columns, so a path that is a number (`2\t3\t7`) is never counted. A binary file's `-` becomes `Number("-") || 0`, so it adds nothing. The integration test adds a `.png` and still gets 2140.
- **Range:** the range is `base..commit` from `branchOf`, which is the judged range.

**`host.jobs.defaultBudgetUsd`:** the addition is needed. The Done means make the core default both the small-diff budget and the floor the growth starts from, and no host member gave a plugin that value. It is recorded in `docs/plugin-api.md` (host table row and "Changes since entry 51", AR0788). It is read-only, 4 core lines, and pinned by `host.test.ts` to a config value other than the default (3.5).

**Option checks at load:** `usd` requires `typeof number`, `Number.isFinite` and `>= 0`. There are tests for -1, `"2.5"`, NaN, Infinity and `null`, plus 0 and 7.5 accepted.

**The 6 survivors:** I agree all are equivalent or help text only.
- **`delivery.ts:40` hunk revert:** it only changes the options type annotation, which has no runtime effect.
- **`delivery-options.ts:35` (4 mutants):** numbers in the `about` help text. Testing them would pin wording.
- **`delivery-options.ts:28`, dropping `typeof value === "number"`:** `Number.isFinite` does not coerce, so the check refuses the same inputs.

**Delivery line budget 2511 → 2563:** it is not in the ticket's Decisions, and it does not need to be. The styleguide asks for a package budget raise to show in the merge's `outcome.md`; only a `RED_FILES` entry needs its reason in Decisions. No changed source file leaves the green zone: `review-command.ts` 144, `hand-back.ts` 152, `delivery.ts` 167, `jobs.ts` 175, `plugin-host.ts` 147.

**Resources:** `df -i` was at 37% and about 18.7 GB of memory was available before the long runs; neither run needed stopping.

## Notes
- (minor) `packages/delivery/src/review-command.ts:107`: `spawnSync` uses the default 1 MiB `maxBuffer`, so on a `--numstat` diff over roughly 20k files the output is cut and the line count comes out low. The budget is then smaller, never larger.
- (minor) `packages/core/src/host-jobs.ts:26`: the comment points to `docs/commands/spawn.md`, which is a path inside core's docs, not the repository root.

## Checks (on `41d57e27`)
- **`npm run check`:** passed (tsc, no output).
- **`npm test`:** 2057 tests, 1992 pass, 0 fail, 65 skipped.
- **`npm run mutate`:** one call, stopped by time: `13 mutants, 12 caught, 1 survived; 70 not run (time)`. The survivor was the `delivery.ts:40` hunk revert, the same one the worker reported. I did not resume it, to stay inside your $1.70 limit, so the full mutant set was not run in this review.

FAIL