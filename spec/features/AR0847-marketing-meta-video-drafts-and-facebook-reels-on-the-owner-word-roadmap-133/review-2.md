# AR0847 - Review 2

- Job: 2026-12-26-review-6dd8d510
- Branch: arthur/2026-12-26-worker-bccdaf92
- Commit reviewed: 2cbeb934a7e33727609e545aaac55e80be00bc61
- Verdict: PASS

## Final message

## Findings

No finding blocks the merge. Both findings of review 1 are fixed:

- **Stale docs:** `speak.md:72` and `reel.md:144` no longer call Facebook Reels unbuilt. The "not built yet" lines that remain are about Stories or Instagram Reels, which is still true.
- **Refused handoff line:** `arthur reel render` now prints `--networks <nets>`, and `reel-render.test.ts:132` pins it. I ran its words through the plugin on the fake host with `facebook`, with and without `--ai`, leaving out `--project`. Both made a draft with exit code 0.

Review 1's four notes are fixed too. The refused upload's connection is now closed, and failed copies leave no partial file; a test for each fails when I remove the fix.

The diff delivers roadmap 133, and each edge case in its Done means has a test. The budgets (3683 for marketing-meta, 864 for reels-editor) match the ticket's Decisions on main. The changes in reels-editor, speak and orchestration fall outside the ticket's Scope In. Review 1 asked for them, and the worker's final message gives that reason for reels-editor.

## Notes

- (risk) packages/marketing-meta/src/meta-facebook.ts:62: a reel that fails Meta's processing after the finish call loses its video id. `failure(write, "facebook", error)` gets no `id`, so the draft is `failed` and only its error line names the video. In a probe, a reel scheduled with `video_state=SCHEDULED` and then answered `video_status: error` could not be removed: `delete facebook <video id>` said "is not a post id" and `unschedule` said "not scheduled". Whatever Meta still holds must be removed in the app. Suggestion: keep the id on this `failed` state and let `delete` accept it.
- (minor) packages/marketing-meta/src/marketing-meta.ts:60: an `uploadUrl` without a version path passes the load check. From the code, not run: `https://rupload.facebook.com` gives an empty version, so uploads would go to `/video-upload//<id>`.

## Checks

All ran on `2cbeb934`.

- **`npm run check && npm test`:** `tsc` finished with no errors. 2509 tests, 2443 passed, 0 failed, 66 skipped. The skip reasons shown are no systemd user manager and no Unix sockets in the sandbox. This matches the worker's claim.
- **`npm run mutate`:** three calls, the first two cut by time. The final summary was 100 mutants, 99 caught, 1 survived, 631 not run (`--max 100`). The survivor is `graph-api.ts:77`, "hunk reverted to the base"; it only restores unused names in a destructuring, so behavior does not change.
- **Hand mutations:** 14, each run against `meta-reels`, `meta-writes` and `marketing-meta` tests, and all caught. They covered:
  - closing a refused upload, the `OAuth` header and the `uploadUrl` check
  - the three temporary-file cleanups
  - the 300 MB limit and the 29-day window
  - the Page owner check, the unconfirmed finish, and the resume when Meta already holds every byte
  - deleting an `unknown` reel, a reel with no video, and the Instagram Reels refusal
- **Probes:** throwaway test files for the handoff line and the first note, removed afterwards. `git status --short` is empty.
- **Not run:**
  - `arthur meta --help` through the real CLI. This checkout has no config, and with a temporary one the projects plugin refuses to load inside a job. I read the doc page as a file instead.
  - Any real Meta call. `Authorization: OAuth`, `permalink_url` and `from` stay with the owner's smoke run, as the worker says.

PASS