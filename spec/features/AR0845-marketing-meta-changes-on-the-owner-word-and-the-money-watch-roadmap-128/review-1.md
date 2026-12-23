# AR0845 - Review 1

- Job: 2026-12-23-review-511d7b8e
- Branch: arthur/2026-12-23-worker-980e41f9
- Commit reviewed: caf9767e225f916425b6a16ef2661a6a21a1cc78
- Verdict: PASS

## Final message

I found nothing that fails this branch. It delivers roadmap 128 end to end, and each edge case in its Done means has a test. All 100 mutants from `npm run mutate` were caught, and so were 27 more I made by hand on the key behaviours.

- **Failed test in the full run:** `npm test` had one failure, in `packages/discord/test/discord.test.ts:206`, a file this range does not touch. The file passed when run alone, so by `verify.md` it does not count against the branch.
- **Ticket:** the raise to 2563 lines and the `decision.md` edit outside the Scope are both in the Decisions on main. No `marketing-meta` source file is over 200 lines.
- **Vision:** `spec/vision.md` still lists 128 as to come. F1 records it, and the worker role sends vision lines there.
- **Departures from the plan:** the watch makes two reads per campaign instead of one, and `ads budget` counts spend plus what can still be spent. The final message gives a reason for both.

## Notes

- (bug) packages/marketing-meta/src/ads-watch.ts:57: A failed ads read silences the spend notices. The ads are read before the spend is judged, so an error there drops the 80% and 100% notices though the spend is already known. With 600 of 600 PLN spent and the ads read refused, my probe got no notice and one log line. It repeats every hour while that read fails; Meta's own `spend_cap` still stops the campaign.
- (risk) packages/marketing-meta/src/ads-commands.ts:29: Starting a campaign again turns on ads the owner had paused. `ads start` now accepts a `started` campaign that Meta shows paused, and sets every recorded ad `ACTIVE`. In my probe, `a2`, paused through `ads pause`, came back `ACTIVE` on the start's decision. The key's hash covers its paused status, but the ask line does not say the ad will run again.
- (risk) packages/marketing-meta/src/ads-watch.ts:67: Raising `capPerCampaign` does not bring the notices back. `watch.json` keeps `near` and `reached` without the cap they were for. After both were told at 600, a cap of 1000 with 1000 spent gave nothing new.
- (minor) packages/marketing-meta/src/ads-watch.ts:50: A campaign past its end date stays `started` until `ads end`, so it still costs two Meta reads an hour.
- (minor) packages/marketing-meta/src/ads-changes.ts:94: The cap check uses the piece's current `capPerCampaign`, not the `spend_cap` set on Meta at creation. After the cap is raised, a budget can pass this check though Meta stops the campaign at the old cap.

## Checks, all on `caf9767e`

- **`npm run check && npm test`:** `tsc` had no errors. Of 2328 tests, 2261 passed, 1 failed (the Discord one above) and 66 were skipped.
- **`node --import @arthur/core/testing --test packages/discord/test/discord.test.ts`:** 21 of 21 passed.
- **`marketing-meta` tests, with `test/structure.test.ts` and orchestration's decision tests:** 231 of 231 passed.
- **`npm run mutate`:** three calls to finish. 100 mutants, 100 caught, 0 survived; 555 were not run because of the 100 cap.
- **Mutations by hand:** 27 of 27 caught by the changes, watch and campaign tests. They covered:
  - the limits of the cap, the daily minimum and the 80% and 100% notices;
  - the amount in the budget key, and the refusals for ended, never started and disapproved;
  - the `started` rollback, the paused state of a new ad, record merging and the hourly timer.
- **Probes:** three temporary tests against the fake API gave the results in the first three notes. I removed them, and `git status` is clean.
- **Not checked:** I did not get `arthur meta` to run through the real CLI, because my minimal throwaway config did not load. The worker's CLI run is therefore not reproduced; I tested the command only through the fake host. I did not open Meta's reference pages, and nothing called the real Meta API.

PASS