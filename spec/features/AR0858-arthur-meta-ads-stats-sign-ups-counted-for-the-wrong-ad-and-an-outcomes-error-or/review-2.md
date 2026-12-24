# AR0858 - Review 2

- Job: 2026-12-24-review-67fae75d
- Branch: arthur/2026-12-24-worker-f961334e
- Commit reviewed: bb6f4d02091d1a5b7abf835ecce6f7174029fcd5
- Verdict: FAIL

## Final message

## Findings

1. **`packages/marketing-meta/src/ads-stats.ts:136` (test: `packages/marketing-meta/test/meta-ads-stats.test.ts`, "a utm_content no ad has is printed on a line…"): the limit of the "count of the rest" is not tested.**
   - **Mutation:** changing `rest > 0` to `rest > 1` leaves all 199 `marketing-meta` tests passing.
   - **Effect:** with exactly 21 unknown `utm_content` values, that mutant prints 20 and drops the last one without `, and 1 more`.
   - **Why it fails the branch:** Done means asks for "at most 20 of them with the count of the rest". The review criteria fail a branch when the tests miss a limit moved by one, and the styleguide asks for the values at each limit. The test covers only 20 and 23.
   - **Fix:** add a `many(21)` row that expects `, and 1 more`. The code itself is right.

2. **`packages/marketing-meta/src/ads-campaign.ts:125` (test: `packages/marketing-meta/test/meta-ads-names.test.ts`): no test covers holding the names when an older unfinished `create` goes on.**
   - **Mutation:** deleting `else keep();` leaves all 199 tests passing.
   - **Why the line matters:** a `creating` record from before this branch has no `names`. This line saves them before Meta is asked. Without it, if Meta refuses the next object, another campaign can take the same ad name, which is the double count F1 closes.
   - **Doc claim:** `docs/commands/meta.md` says a campaign holds its names "before any object is made".
   - **Fix:** resume a `creating` record without `names`, have Meta refuse the next object, then assert that the names are in the record and that another campaign's `create` is refused.

I found no fault in the code's behaviour against Done means. Review 1's roadmap finding and both of its notes are fixed. The extra `ads add` refusal, the `ads report` rule, the 3108 budget and "122 to 129 built" are all in the ticket's Decisions.

## Notes

- (minor) packages/marketing-meta/src/ads-stats.ts:132: U+2029 is not tested. Removing `\p{Zp}` from the cleaning passes all 199 tests; the test row has U+2028 but no U+2029.
- (minor) packages/marketing-meta/src/ads-outcomes.ts:35: `child.kill("SIGKILL")` can be deleted with all tests passing on Linux. It is the only thing that ends the command where there is no `/proc`; the worker's message says so.
- (minor) packages/marketing-meta/src/ads-outcomes.ts:34: neither half of the `exitCode`/`signalCode` guard against a reused pid is tested. Dropping either one survived.

## Checks

All on `bb6f4d02091d1a5b7abf835ecce6f7174029fcd5`.

- **`npm run check && npm test`:** the type check passed. 2405 tests: 2339 pass, 0 fail, 66 skipped, matching the worker's numbers.
- **`npm run mutate`, one call:** 26 mutants, 26 caught, 0 survived, 74 not run (time), 126 not run (`--max 100`). I did not rerun it, because its result proves nothing here. In mutate's own scope the unchanged package tests already fail (198 of 199 pass): the hard-link test in `meta-ads-campaign.test.ts` fails there, as AR0862 describes.
- **The same mutants with a passing baseline:** I used a throwaway copy of `mutate.ts` that ran the five other `meta-ads-*` test files.
  - All 226 mutants ran: 201 caught, 25 survived.
  - I replayed the survivors that could matter, plus some hand mutations, 12 in all, against the whole package. 8 were caught and 4 survived: the two findings, `\p{Zp}` and `child.kill`.
  - By reading, the other survivors are the pid guard noted above or changes with no visible effect, such as the number of sweep passes.
- **Package tests on the restored tree:** 199 pass, 0 fail.
- **Not run:** `npx arthur meta --help` and a real 60 s wait. I read the changed doc sections in full instead.
- **State left behind:** every mutation was restored, the throwaway files are removed, `git status --short` is empty, and I found no leftover test process.

FAIL