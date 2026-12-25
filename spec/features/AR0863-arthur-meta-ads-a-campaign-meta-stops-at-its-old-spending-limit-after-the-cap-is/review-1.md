# AR0863 - Review 1

- Job: 2026-12-25-review-9dfc6695
- Branch: arthur/2026-12-25-worker-de24acae
- Commit reviewed: d4c72df78de3979d3aa0976152c283aa8bf604c6
- Verdict: FAIL

## Final message

**Findings**

1. `packages/marketing-meta/test/meta-ads-watch.test.ts:10-12`: the header comment still states the rule this branch replaced. It says "each started campaign's spend once an hour, one notice at 80% of the cap, one at 100% or more".
   - The watch now goes by the lower of `capPerCampaign` and Meta's `spend_cap`. The file's own new test (created at 600, cap raised to 1000) expects the notice at 480 PLN, which is 48% of the cap.
   - The branch corrected the same sentence in `src/ads-watch.ts:10-13`, the docs, the roadmap and the example config, and edited this test file, but missed this line.
   - The review criteria fail a branch when a code comment "still says what the branch changed" in a file the Scope's Out does not name. This file is in Scope's In.
   - Fix: say "80% of the lower of `capPerCampaign` and Meta's `spend_cap`, one at 100% or more of it".

This is the only blocker. I found no fault in the watch, the report line, the end proposal or the budget moves against the ticket's Done means. The worker's two choices (telling again at the same amount after a raise, and using the last-read `spend_cap` when the read is refused) are consistent with the ticket, documented and tested.

## Notes

- (risk) packages/marketing-meta/src/ads-report.ts:86: a refused `spend_cap` read now hides the campaign's numbers. The read comes before the campaign line is pushed, so a started campaign loses its spend line, which the base printed before the refusal. Paused and ended campaigns, which the base never read `spend_cap` for, lose their verdicts too. With a named campaign the command ends on the refusal. The worker disclosed only the paused and ended case. No report test refuses this read.
- (minor) packages/marketing-meta/src/ads-campaign.ts:61: the message always says "set when the campaign was created", which is wrong if the owner changed `spend_cap` in Ads Manager. `ads budget` already used the same wording.
- (minor) packages/marketing-meta/src/ads-report.ts:95: my mutation run had 13 survivors, the worker's had 12. The extra one is `min_daily_budget ?? -1`. It behaves the same as `?? 0`, on an expression the branch did not change.

**Checks, on `d4c72df7`**

- **`npm run check && npm test`:** `tsc` was clean. 2453 tests: 2387 pass, 0 fail, 66 skipped. The skip reasons shown are no systemd user manager and Unix sockets refused in the sandbox. This matches the worker's counts.
- **`npm run mutate`, two calls:** 100 mutants, 87 caught, 13 survived, none left for time, 6 beyond `--max 100`. I read each survivor. They are equivalent, sit on conditions the branch did not change, or differ only for a 0.01 `spend_cap` or a hand-edited `watch.json`. I count none as a missing test of a key behavior.
- **Base `src/` under the branch's watch and report tests:** 7 of 59 fail, including the raised-cap test that replaces the pinned silence and the report test for Meta's limit.
- **Nine mutations by hand, each caught by at least one test:**
  - the switch to Meta's limit dropped
  - stored `meta` forgotten
  - stored `held` forgotten
  - the refused read not logged
  - the refused read aborting the spend check
  - the `spend_cap` 0 guard removed
  - `<` changed to `<=` between the two limits
  - the report ignoring `spend_cap`
  - `>=` changed to `>` in the end proposal
- **State and scope:** the checkout is restored and `git status` is clean. The `marketing-meta` budget raise to 3192 is in the ticket's Decisions, and no `marketing-meta` file is in yellow or red. The ticket has no `findings.md` on the branch or on main.
- **Not run:** the real Meta API, and the `arthur meta ads` commands outside the test suite.

FAIL