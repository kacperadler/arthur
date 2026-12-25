# AR0866 - Review 1

- Job: 2026-12-25-review-6f6ebf5c
- Branch: arthur/2026-12-25-worker-5c3ee6f9
- Commit reviewed: 5c58a1ffd4a93acac62b6ff6a5728c7d0d63d67a
- Verdict: FAIL

## Final message

## Findings

1. **`packages/marketing-meta/src/ads-campaign.ts:147-148`: no test covers the note being recorded before the POST, which is the crash protection the branch claims.**
   - **Claimed in:** the header comment ("a lost one, a crash meanwhile"), `meta.md:55` ("a crash meanwhile"), the new AR0866 line in roadmap entry 126 ("lost, or a crash meanwhile") and the worker's final message ("noted in `campaign.json` before it is posted").
   - **Surviving mutation:** remove the `keep()` before `made(...)`, and in the `catch` call `keep()` for every failure. The note is then written only once a failure comes back. All 226 `marketing-meta` tests still pass.
   - **The mutant is not equivalent:** I read `campaign.json` while each POST was in flight. The tip holds `the campaign`, `ad set warsaw` and `ad a1`; the mutant holds no note for any of the three. A process killed during the POST would leave no note, so the next `ads create` would post the object again, which is the bug this ticket fixes.
   - **Why the tests miss it:** the three lost-answer tests use only `not-json`, where the process survives and reaches the `catch`. `npm run mutate` does not try this mutation.
   - **Why it fails the review:** the criteria fail a new behavior whose test still passes with that behavior removed.
   - **Fix:** the code at the tip is correct, so only a test is missing. For each of the three routes, script the fake with `{ pages: () => ... }`, which runs during the request, and assert `record().asked` there.

The rest of the ticket holds:
- After a lost campaign, ad set or ad answer, the next `create` sends nothing and prints the one line with the way out.
- `discard` works on such a record, and a creation after it starts clean.
- A creation Meta refused is still picked up.
- The header comment, `meta.md` and roadmap entry 126 are updated.
- The final message explains the yellow file, the budget raise and the change to `ads-commands.ts`.

## Notes

- (bug) packages/marketing-meta/src/ads-campaign.ts:100: a 2xx JSON answer without an `id` is recorded as the id `unknown`. Reproduced on the fake API for a campaign, ad set and ad: `ads create` exits 0 with "created paused", state `paused`, and the note is cleared. The base has the same `maker` line. F1 covers only non-2xx answers.
- (minor) packages/marketing-meta/test/meta-ads-campaign.test.ts:325: the comment says a timeout or dropped connection is "alike", but only `not-json` is run. The shared `unanswered` mark in `graph-api.ts` supports it by reading only.

## Checks

All on `5c58a1ffd4a93acac62b6ff6a5728c7d0d63d67a`:
- `npm run check && npm test`: `tsc` printed no errors; 2462 tests, 2396 pass, 0 fail, 66 skipped. This matches the worker's claim.
- `npm run mutate`: 63 mutants, 63 caught, 0 survived. This also matches.
- Hand mutations, each run against the `marketing-meta` tests:

| Mutation | Result |
|---|---|
| Note written only after a failure | **survived**, 226 pass, 0 fail |
| Write before the POST removed, `catch` unchanged | caught, 3 fail |
| Note not cleared on success | caught, 10 fail |
| `discard` never mentions the stray campaign | caught, 1 fail |

- A throwaway probe test gave the in-flight and missing-`id` results above. I removed it and restored the source; `git status --short --branch` shows no changes.
- Not run: the worker's claim that the new tests fail on the old source, the real `arthur meta` CLI, and the real Meta API.

FAIL