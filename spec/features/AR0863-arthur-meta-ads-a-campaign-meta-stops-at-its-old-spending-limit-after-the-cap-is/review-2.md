# AR0863 - Review 2

- Job: 2026-12-25-review-eee5dceb
- Branch: arthur/2026-12-25-worker-de24acae
- Commit reviewed: 2585e5cffe5238ab1cd293a7c164f6a0dd7e2bfc
- Verdict: PASS

## Final message

**Findings**

None that block the merge. Review 1's blocker, the stale header comment at `packages/marketing-meta/test/meta-ads-watch.test.ts:10-12`, now states the lower-limit rule. I searched the docs, roadmap, example config, source and test comments and found no other line stating the old rule.

Review 1's `risk` note is fixed too. When Meta refuses the `spend_cap` read, `packages/marketing-meta/src/ads-report.ts:85-88` keeps the numbers, verdicts and proposals and adds a line with the refusal. This is tested for started, paused and ended campaigns.

Against the Done means:
- **Raised cap:** a campaign created at 600 PLN with the cap raised to 1000 gets one notice at 480 and one at 600, each naming Meta's limit. The test that pinned the silence now expects this.
- **Lower `capPerCampaign`:** its notices keep today's wording.
- **Refused `spend_cap` read:** the watch still sends the `capPerCampaign` notices and logs each failed read. If it read a `spend_cap` earlier, it goes by that one, as `meta.md` says.
- **Report:** the campaign line, the end proposal and the budget moves all use the same limit.
- **Docs and budget:** `meta.md` and roadmap entries 128 and 129 describe it. The line budget of 3192 matches the ticket's Decisions, and no `marketing-meta` file is yellow or red.

## Notes

- (minor) packages/marketing-meta/src/ads-campaign.ts:61: "set when the campaign was created" can be wrong. If the owner changes `spend_cap` in Ads Manager, the notice and the report still say this; `ads budget` already used the same words.
- (minor) packages/marketing-meta/src/ads-watch.ts:63: a refused read judges by the last-read `spend_cap`. If the owner changed it in Ads Manager meanwhile, notices go by the old amount until a read succeeds.
- (minor) packages/marketing-meta/src/ads-proposals.ts:79: no test covers `higher > budget(to)`. Mutants that remove it or change it to `>=` survive; the condition itself is unchanged from the base.

**Checks, on `2585e5cf`**

- **`npm run check && npm test`:** `tsc` was clean. 2454 tests: 2388 pass, 0 fail, 66 skipped, the same counts as the worker's. The skip reasons shown are no systemd user manager and Unix sockets refused in the sandbox.
- **`npm run mutate`, two calls:** 100 mutants, 86 caught, 14 survived, none left for time, 10 beyond `--max 100`. The survivors are the ones the worker lists. I count none as a missing test of a behavior this ticket adds.
- **14 mutations by hand, each caught by at least one of the watch, report and changes tests:**
  - Report: refusal not caught, refusal line dropped, `spend_cap` ignored.
  - Watch: refusal not logged, refusal aborting the spend check, switch to Meta's limit not told, stored `held` forgotten, stored `meta` forgotten, the 80% and 100% limits each moved from `>=` to `>`.
  - `lowerLimit`: `<` changed to `<=`, the 0 guard removed.
  - Proposals: the end limit and the move limit each moved by one.
- **Base `src/` under the tip's tests:** 8 of 84 fail; all 84 pass on the tip.
- **State:** the checkout is restored and `git status` is clean. The ticket has no `findings.md` on the branch or on main.
- **Not verified:** `npx arthur meta --help` could not load the plugin, because this checkout has no `arthur.config.ts`; I read the doc page in the repository instead. I did not run the `arthur meta ads` commands outside the test suite, and I never called the real Meta API.

PASS