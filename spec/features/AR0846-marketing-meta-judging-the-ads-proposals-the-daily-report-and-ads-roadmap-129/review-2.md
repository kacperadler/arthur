# AR0846 - Review 2

- Job: 2026-12-24-review-8a94d46e
- Branch: arthur/2026-12-23-worker-6580846d
- Commit reviewed: 40b2f453009a763c09846b386a0f9b7f58f932cd
- Verdict: FAIL

## Final message

## Findings

1. **Ten documented behaviours have no test that fails when they are broken.** `review.md` counts this as a FAIL. The code itself reads correctly in each case; what is missing is the test. I made each mutation by hand, and the whole of `packages/marketing-meta/test` still passed (182 tests, 0 fail).
   - `packages/marketing-meta/src/ads-proposals.ts:44`: drop `b.cost - a.cost ||`. `meta.md` promises "the dearest first", and this order also decides which weak ad stays running. In the only test, sorting by spend gives the same order.
   - `ads-proposals.ts:60`: delete the `.toSorted(...)`. `meta.md` promises a move "from the dearest to the cheapest". The tests always list the ad sets from cheapest to dearest, so they never exercise the sort.
   - `ads-proposals.ts:57`: `set.ads.some((ad) => ad.enough)` to `every`. The doc says "at least one ad with enough data".
   - `ads-proposals.ts:47`: `left > 0` to `left > 1`. The doc says an ad set that keeps an `ACTIVE` ad takes part in a move. No test has a move with exactly one ad left.
   - `ads-proposals.ts:36`: `verdicts.length > 0` to `> 1`. No test proposes `ads end` when the only judged ad is weak.
   - `ads-proposals.ts:79`: `lower * 10 >= from.spent * 11` to `>`. Exactly 110% of the spend is not tested, only 98.8 and 99.6 PLN around 99.
   - `ads-report.ts:48`: `run.sets.every(...)` to `some`. With one ad set ended and another running, the daily report would silently send nothing. No test has ad sets with different end dates.
   - `ads-report.ts:71`: drop `unit === "result" &&`. With sign-ups available, an ad set with a goal Arthur never sets would wrongly get `no verdict`.
   - `ads-report.ts:97`: replace the `[token]` masking with `kept`. The masking test goes through `arthur meta ads report`, where `meta-command.ts:65` masks again. `/ads` and the daily message rely on line 97 within the plugin, and neither is tested with a token in an ad's name. The core's own masking of env-file values is a second layer, so this is a missing test, not a shown leak.
   - `ads-send.ts:37` and `:57`: `===` to `!==` in the project lookup. The outcomes command would then run in another project's checkout. Every project in the tests shares one checkout path.

2. **The claim "522 mutants, 522 caught, 0 survived" does not hold.** `review.md` also counts this as a FAIL.
   - **Cause:** inside this job's sandbox, `mutate` reports even a no-op mutant as caught. Its test runs fail at `packages/marketing-meta/test/meta-ads-campaign.test.ts:273`, where a hard link is refused with `EXDEV`. That file passes in a normal run. The worker probably hit the same thing, but I did not see its run.
   - **Real result:** I ran the same 522 mutants against `meta-ads-report.test.ts` alone: 464 caught, 58 survived. Many of the 58 change nothing, such as `?? 0` defaults and the `DAY` constant. Those that matter are in finding 1.
   - **For the next round:** a `0 survived` from `npm run mutate` on this package proves nothing until that is fixed. Leave `meta-ads-campaign.test.ts` out of the run, or apply the mutations by hand.

**Review 1's findings are fixed.**
- Its five mutations are now caught.
- Reach costs are given per 1000 reached.
- Every campaign's proposals come before any verdict, and a cut says how many commands it took.
- The line budget raise to 2970 is in the ticket's Decisions on main.

## Notes

- (risk) packages/marketing-meta/test/meta-ads-campaign.test.ts:273: `mutate` counts every mutant of this package as caught in a job sandbox. The hard link fails with `EXDEV` there, and `test/mutate.ts` never checks that the unmutated tests pass first; both files are outside the range.

## Checks (all on 40b2f453)

- **`npm run check && npm test`:** `tsc` printed no errors. 2360 tests, 2294 pass, 0 fail, 66 skipped.
- **`npm run mutate`:** two calls, the first cut by time. 100 mutants, 100 caught, 0 survived, 609 not run (`--max 100`). Finding 2 explains why this proves nothing here.
- **No-op check:** two unchanged files put through a throwaway copy of `mutate` were both reported caught, each with 1 failing test (`EXDEV`).
- **All mutants, using throwaway copies of `mutate`:**
  - The four new files, against the report test alone: 522 mutants, 464 caught, 58 survived.
  - The other changed source files, against the package's tests without `meta-ads-campaign.test.ts`: 193 mutants, 189 caught, 4 survived. I count none of those four as a finding.
- **One mismatch:** the copy of `mutate` counted the masking mutant (`ads-report.ts:97`) as caught, but it survived every direct run of the whole package. I rely on the direct runs.
- **Mutations by hand:** 36 against the `meta-ads*` and `marketing-meta` tests, 33 caught and 3 survived. The third survivor, `higher > budget(to)`, only matters for moves of a few grosze, so it is not a finding. I then confirmed the mutations in finding 1 against the whole package.
- **Refactor:** I compared `statsOfAds` in `ads-stats.ts` with the base and found no change in behaviour.
- **Not checked:** I did not run the real CLI by hand, because the command guard refused the isolated run. The suite's own test runs `arthur ads --help` through the real CLI and passes. Nothing called the real Meta API.
- **Clean-up:** every mutation is restored, the throwaway files are removed, and `git status --short` is empty.

FAIL