# AR0846 - Review 1

- Job: 2026-12-23-review-74fbb729
- Branch: arthur/2026-12-23-worker-6580846d
- Commit reviewed: 54e1905fac5205f09ad5022ff564500a90ac0d88
- Verdict: FAIL

## Final message

1. `packages/marketing-meta/src/ads-proposals.ts:47,58,75`, `ads-report.ts:59`, `marketing-meta.ts:40`: **five behaviours have no test that fails when they are removed.** `review.md` counts this as a FAIL. I made each mutation by hand, and all of `packages/marketing-meta/test` still passed (0 fail). For the last one I also ran the root tests, which passed too.
   - **Same name, other ad:** remove `&& kept.ids.ads[own] === field(ad, "id")` (`ads-report.ts`). This is the only guard against an ad made in Ads Manager under a recorded ad's name. Without it, that ad counts as recorded and its proposal names the other ad (`ads pause spring a1`). The existing test only covers an unrecorded ad with a different name.
   - **New ad in an unrecorded ad set:** change `left === 1 && set.recorded` to `left === 1`. `meta.md` says an ad set that Arthur's record lacks "gets no command". No test has such an ad set.
   - **Budget move with an unrecorded ad set:** change `set.recorded && set.ads.some(...)` to `set.ads.some(...)`. The same documented promise is untested for the two `ads budget` commands.
   - **Daily minimum for a total budget:** change `(daily(from) ? lower : Math.round(lower / days)) >= least` to `(!daily(from) || lower >= least)`. `meta.md` says a daily share below `min_daily_budget` is never proposed. Only daily budgets are tested, at 1600 and 1601.
   - **Plugin order:** remove `after: ["schedule"]`. No test lists `schedule` after `marketing-meta` with `ads.reportAt` set, which is the case this line exists for.

2. `packages/marketing-meta/src/ads-judge.ts:44` (also the budget move's reason, `ads-proposals.ts:80`): **the reason given for a reach ad set is not readable as numbers.**
   - Cost per result is spend per person reached, rounded to 0.01. Reach normally costs a fraction of that.
   - With 8, 16 and 8 PLN for 2000 people each, the report printed: `pause ad a2 of ad set warsaw: cost per result 0.01 PLN, 2.00 times the ad set's median 0 PLN`.
   - Roadmap 129 asks for each proposal "with its reason in numbers", and the owner decides on this line. `OUTCOME_AWARENESS` with `REACH` is one of the plugin's supported goals.
   - `ads stats` already prints `cost per 1000 reached` for this goal. The reach test checks only the verdict words, so it misses this.

3. `packages/marketing-meta/docs/commands/ads.md:9` and the comment in `ads-report.ts` ("The verdicts last: a report cut to one message keeps the proposals"): **this is false when a project has more than one started campaign.**
   - Proposals come first only within each campaign, so the first campaign's verdicts can push the next campaign's proposals past the cut.
   - I ran two campaigns of 40 ads each. The whole report had two `ads pause` proposals, and the `/ads` reply had one.
   - The daily message uses the same cut, so the agent told to ask the owner about each proposal does not see the second one. Only the generic `… cut` line hints at it.
   - Either put every campaign's proposals before any verdicts, or correct both texts and name what was cut. Add a test with two campaigns.

## Notes

- (minor) test/structure.test.ts:42: The budget raise is not in the ticket's Decisions. It went from 2563 to 2956 (+393, against about 160 planned), and the ticket's Scope asks for it to be recorded there. The worker says its edit was refused, so the coordinator has to add it.
- (minor) packages/marketing-meta/src/meta-options.ts:30: Two blank lines in a row before `table`.

## Checks (all on 54e1905f)

- **`npm run check && npm test`:** `tsc` printed no errors. 2355 tests, 2289 pass, 0 fail, 66 skipped.
- **`npm run mutate`:** the first call was cut by time (62 caught, 38 not run). The second call finished it: 100 mutants, 100 caught, 0 survived, 580 not run (`--max 100`).
- **Mutations by hand:** 38 tried against the plugin's `meta-ads*` and `marketing-meta` tests, 32 caught and 6 survived.
  - Five of the survivors are finding 1.
  - The sixth, removing `Object.hasOwn(kept.ids.ads, own) &&`, changes nothing because the id comparison after it already covers that case.
- **Probes for findings 2 and 3:** a throwaway test file against the fake Meta API, run on the restored tip and then deleted.
- **Base comparison:** I read the refactored parts of `ads-stats.ts` and `ads-changes.ts` against the base and found no change in behaviour.
- **Not checked:** `npx arthur ads --help` and `npx arthur meta --help` did not print their pages, because this checkout has no `arthur.config.ts`. I read those pages on disk instead. I did not repeat the worker's end-to-end run of the real CLI.
- `git status --short` is empty after the last restore.

FAIL