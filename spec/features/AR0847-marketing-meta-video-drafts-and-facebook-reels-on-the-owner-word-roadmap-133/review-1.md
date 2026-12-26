# AR0847 - Review 1

- Job: 2026-12-26-review-f1434661
- Branch: arthur/2026-12-26-worker-bccdaf92
- Commit reviewed: 193f5f920d73dada14255d68b6a7a1289a27f646
- Verdict: FAIL

## Final message

## Findings

1. **`packages/speak/docs/speak.md:72` and `packages/reels-editor/docs/commands/reel.md:144`: two doc pages still say the feature this branch builds does not exist.**
   - `speak.md` says the `arthur meta draft new` line "needs roadmap 133, which is not built yet, so until then mark the post as AI-made where you publish it".
   - `reel.md` says "`--kind reel` ... is not built yet: until it is, the handoff is the path alone, `arthur send <reel.mp4>`".
   - After this merge both are false. They tell the coordinator to skip the new command and mark AI media by hand.
   - The review criteria fail a branch when a doc line still says what it changed, in a file the Scope's Out does not name. Out names only Instagram Reels and Stories. Searching the repo for "roadmap 133" finds both lines.
   - Fix: update both sentences.

2. **`packages/marketing-meta/src/meta-usage.ts:30` (`need: ["--networks"]`): the command `arthur reel render` prints for this feature is refused.**
   - `packages/reels-editor/src/reel-ffmpeg.ts:175` prints `arthur meta draft new --kind reel --video … --cover … [--ai] --text-file <caption> --project <p>`, with no `--networks`.
   - I ran those words (without `--project`) through the plugin on the fake host. They printed the usage lines and exited 2. With `--networks facebook` added, they exited 0 and made `shop/1`.
   - `reel.md:21` and `reel.md:144` show the same broken line, and `packages/reels-editor/test/reel-render.test.ts:132` pins it.
   - Correcting finding 1 alone would send the reader to a command that fails.
   - Fix: add `--networks <nets>` to the printed line, its test and both doc lines. If those files stay untouched, the final message must give the reason.

I found no defect in the reel code that fails the branch. The key, the decision gate, the upload host, the resume, the `unknown` and `failed` records and the owner check match roadmap 133, and the tests cover its listed edge cases. The budget of 3652 is recorded in the ticket's Decisions on main.

## Notes

- (risk) packages/marketing-meta/src/rupload.ts:29: a refused upload is not stopped. When the host answers before reading the whole body, `upload` throws but never destroys its request. In a probe with a 200 MB file and an immediate 400, the server had 0.4 MB at the refusal and 3 MB 1.5 s later. The resume can then run beside the first request, and the CLI sets only `process.exitCode`, so a stalled request may hold the command open until the 15-minute limit (this last part is inferred, not run).
- (minor) packages/marketing-meta/src/draft-video.ts:88: a failed copy leaves its partial file. If `copyFileSync` throws (a full disk), `.upload.<pid>` stays in the draft folder. `writeVideo` has the same gap at line 52.
- (minor) packages/orchestration/docs/commands/decision.md:36: an `unschedule` key is said to name a post id or a photo id. It can now also be a reel's video id, as `meta.md` says.
- (minor) packages/marketing-meta/test/meta-reels.test.ts:539: there is no blank line between the last two tests.

## Checks

All ran on `193f5f92`.

- **`npm run check`:** `tsc` finished with no errors.
- **`npm test`:** 2502 tests, 2436 passed, 0 failed, 66 skipped. The skip reasons shown are no systemd user manager and no Unix sockets in the sandbox. This matches the worker's claim.
- **`npm run mutate`:** three calls, the first two cut by time. The final summary was 100 mutants, 99 caught, 1 survived, 613 not run (`--max 100`).
  - The survivor is `graph-api.ts:77`, "hunk reverted to the base". I agree with the worker that it does not change behavior: it only restores two unused names in a destructuring.
- **Hand mutations:** none made.
- **Probe:** a throwaway test file for finding 2 and the first note, removed afterwards. `git status --short` is empty.
- **Not run:** the real `arthur meta` and any real Meta call. The `Authorization: OAuth`, `permalink_url` and `from` questions stay with the owner's smoke run, as the worker says.

FAIL