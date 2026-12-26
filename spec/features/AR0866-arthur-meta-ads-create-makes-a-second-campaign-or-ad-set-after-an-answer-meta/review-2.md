# AR0866 - Review 2

- Job: 2026-12-26-review-996184df
- Branch: arthur/2026-12-25-worker-5c3ee6f9
- Commit reviewed: aa4715e6d918842fd3a7081fd18b389a919fc812
- Verdict: PASS

## Final message

No blocking findings. The branch does what the ticket asks, and review 1's finding is fixed.

- **Lost answers:** after a lost campaign, ad set or ad answer, the next `ads create` sends nothing. It prints one line naming what may exist and the way out; for a campaign, that includes deleting it in Ads Manager.
- **Discard:** `ads discard` works on such a record, and a creation after it starts clean.
- **Refusals:** a creation Meta refused with an error is still picked up as before.
- **Review 1, finding 1:** the three lost-answer tests now read the record while the POST is in flight. The mutant that survived last time (note written only after a failure) now fails all three.
- **Review 1, bug note:** a 2xx answer without an `id` is no longer recorded as `unknown`. It is treated as unanswered and tested for all three objects.
- **Docs:** the header comment, `meta.md` and roadmap entry 126 match the code, and I found no leftover "never creating anything twice".
- **Reasons given:** the ticket's Decisions cover the budget raise to 3240 and the yellow file. The final message explains the yellow file and the change to `ads-commands.ts`, which is outside the listed Scope.

## Notes

- (minor) packages/marketing-meta/src/ads-add.ts:44: no committed test for `ads add` answered without an `id`. The shared `maker` is tested only through `ads create`. My probe shows it works: the first run stops, and the second takes up the paused ad without posting another.
- (minor) packages/marketing-meta/test/meta-ads-campaign.test.ts:328: of the unanswered cases, only a non-JSON answer and one without an `id` are tested. My probe of a redirect gave the same line for all three objects. I did not run a timeout or a dropped connection; by reading, `graph-api.ts` marks both `unanswered`.
- (minor) spec/features/AR0866-arthur-meta-ads-create-makes-a-second-campaign-or-ad-set-after-an-answer-meta/findings.md:31: F3 says `ads-campaign.ts` has 219 lines, as do the ticket's Decisions. The structure test counts 220, the last value before red.

## Checks

All on `aa4715e6d918842fd3a7081fd18b389a919fc812`:

- `npm run check && npm test`: `tsc` printed no errors; 2465 tests, 2399 pass, 0 fail, 66 skipped. This matches the worker's claim.
- `npm run mutate`: 71 mutants, 71 caught, 0 survived. This also matches.
- Hand mutations, each run against all 229 `marketing-meta` tests:

| Mutation | Result |
|---|---|
| Note written only after a failure (review 1's survivor) | caught, 3 fail |
| `asked` check moved after the brief's hash check | caught, 3 fail |
| Note kept after Meta refuses | caught, 6 fail |
| Missing `id` not marked `unanswered` | caught, 3 fail |

- Base versions of `ads-campaign.ts` and `ads-commands.ts` with the tip's tests: 7 fail. They are the three lost-answer tests, the three no-`id` tests and the broken-record test.
- Throwaway probes on the fake API, 5 of 5 pass:
  - A redirect on each of the three creations: the next `create` sends nothing, and `pause`, `end` and `stats` print the same line.
  - A creative answered without an `id` is posted again, as `meta.md` says.
  - `ads add` answered without an `id`, then run again.
- After the last restore, `git status --short --branch` shows no changes.
- Not run: the real `arthur meta` CLI and the real Meta API.

PASS