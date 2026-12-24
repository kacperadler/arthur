# AR0846 - Review 3

- Job: 2026-12-24-review-7e39b84a
- Branch: arthur/2026-12-23-worker-6580846d
- Commit reviewed: ceb8f6d9afb7ed8bbecfbb041ae6037c6d09550b
- Verdict: PASS

## Final message

## Findings

No blocking findings. The gaps review 2 named are closed.

- **Tests for review 2's behaviours:** I broke each one again by hand, and at least one test now fails every time. An unchanged control passed (43 tests, 0 fail).
- **Removed filter:** dropping `.filter((each) => each.got > 0)` in `ads-proposals.ts` is safe. `ads-judge.ts` marks no ad `enough` when its ad set has no outcome, so `set.ads.some((ad) => ad.enough)` already excludes those ad sets.
- **Withdrawn mutation claim:** the worker withdrew "522 caught, 0 survived" and recorded the cause as F2. My own full run found no survivor that breaks a documented verdict, proposal or limit.

## Notes

- (minor) packages/marketing-meta/src/ads-report.ts:65: the exact 0 for an ad the `outcomes` answer leaves out is not pinned. Changing `run.counts.get(own) ?? 0` to `?? 1` passes all 187 package tests, because the test helper always writes a count for every ad of the brief. The code is right: in my probe an omitted ad printed `sign-ups 0`, was `weak` and got a pause. Removing the default does fail a test. The worker's "`?? 0` defaults change nothing that matters" is therefore not exact here: the mutant prints `sign-ups 1` and another reason, though the verdict stayed `weak`.
- (minor) packages/marketing-meta/src/ads-report.ts:67: no test covers an ad with impressions whose row lacks `inline_link_click_ctr`. `?? 0` to `?? 1` survives, which would drop the "CTR below 0.5%" note. I did not check whether Meta ever omits the field.

## Checks (on ceb8f6d9)

- **`npm run check && npm test`:** `tsc` printed no errors. 2365 tests, 2299 pass, 0 fail, 66 skipped. This matches the worker's numbers.
- **`npm run mutate`:** two calls, the first cut by time at 62 mutants. Final summary: 100 mutants, 100 caught, 0 survived, 606 not run (`--max 100`). F2 explains why this proves little for this package.
- **All mutants of the four report files:** I used a throwaway copy of `mutate` in clones under `/tmp`, running `meta-ads-report.test.ts` alone after confirming it passes unbroken there.
  - 519 mutants, 473 caught, 46 survived.
  - The survivors are defaults for missing fields, rounding slack, the `DAY` constant, one-grosz offsets, a zero-size budget move and equivalent code. The two worth naming are the notes above.
- **Mutations by hand:** 14 against the report and plugin tests, all caught. They cover:
  - the order of pauses and of budget moves
  - the token mask
  - the end rule, two ways
  - one ended ad set
  - an unknown goal with sign-ups
  - the 110% limit
  - `some` to `every`
  - `left > 1`
  - both checkout lookups
  - the daily message's length
  - `after: ["schedule"]`
- **Report test alone:** 37 pass, 0 fail. One earlier run had 1 failure while `npm run mutate` was changing files in the same checkout; I discount it.
- **Read against the ticket and roadmap 129:** thresholds, verdicts, proposals, `/ads`, the daily report, docs, option checks and the shapes file. The `schedule.register` and `coordinator-message` calls match how other plugins use them. The budget of 2970 is in the ticket's Decisions.
- **Not checked:** I did not see the real CLI print the ads page. `npx arthur ads --help` fails here because this checkout has no `arthur.config.ts`, and the command guard refused my run in a temporary folder. The suite's own test runs `arthur ads --help` through the real CLI and passes. Nothing called the real Meta API.
- **Clean-up:** the clones are deleted, `git status --short` is empty and HEAD is still `ceb8f6d9`.

PASS