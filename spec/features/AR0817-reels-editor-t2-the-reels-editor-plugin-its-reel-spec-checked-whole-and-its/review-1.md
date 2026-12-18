# AR0817 - Review 1

- Job: 2026-12-18-review-1411cf4c
- Branch: arthur/2026-12-18-worker-60c80bd6
- Commit reviewed: 050afa5f9d99707e1d2bd21e294b824838439863
- Verdict: FAIL

## Final message

The review fails. The branch covers T2 end to end, but three behaviours from the risks you named have tests that still pass when the behaviour is removed. One of them, "a refused new reel leaves no folder", is a claim in both the doc page and a test title.

## Findings

1. **A refused new reel can leave its folder behind and the tests pass.** `packages/reels-editor/src/reel-command.ts:66`: I deleted `if (!before) rmSync(folder, { recursive: true, force: true });` and every package test still passed. The test at `packages/reels-editor/test/reel-command.test.ts:174` is titled "a new reel leaves no folder" and checks `files()`, but `files()` (`:76`) keeps only paths containing `"."`. An empty `launch/` folder never shows up in it, so the test only proves that no file is left. `docs/commands/reel.md:58` makes the same claim. This is your risk (1).
2. **Nothing tests that ffprobe gets `timeoutSeconds`.** `packages/reels-editor/src/reel-spec.ts:105`: I removed the `limit` argument from `host.jobs.run(..., limit)` and the tests still passed (0 fail). ffprobe would then run with no time limit. The plan's Risks say every tool runs under `nice -n 10` with `timeoutSeconds`, and the doc page promises it. The `nice` part is tested; the timeout is not. This is your risk (2).
3. **Nothing tests that `show` and `list` stay inside the reel's folder.** `packages/reels-editor/src/reel-spec.ts:133`: I removed `COPY.test(copy) && ` from `readSpec` and the tests still passed (0 fail). The test rows `"../../../../etc/passwd"` and `"voice.wav"` are refused only because no file exists at those paths in the test. With the mutation, a hand-edited `spec.json` naming an existing file such as `../../../../../../../../etc/passwd` would pass `readSpec`. `show` would then print a path outside `.arthur/reels-editor`, and later tickets would hand it to ffmpeg. The code as written does refuse it, but no test would catch a change that drops the check. This is your risk (5).

**Voice with both `file` and `text`:** it is accepted, which is what the plan's section "The spec" allows (`{ file, text? }`), and Done means 1 points to that section. Following your instruction, this is not a reason for the FAIL. The plan contradicts itself: its own T2 "Tests" line also lists "both text and file" as a refusal, so the owner should settle it. The accepted case is the row `voice: { file, text }` at `reel-command.test.ts:162`.

Your other risks hold:
- **Whole check first (1):** the spec is checked whole and each problem gets its own line. A refused replacement leaves the old reel byte for byte, as the `files()` comparison shows. Removing the cleanup of the temporary copies is caught.
- **ffprobe on the copy (2):** ffprobe checks the copy, not the original, and the test catches a mutation to the original. Copies are renamed only after every probe passes, and `spec.json` is written after them.
- **Voice (3):** the voice part is `[text, file-copy-hash, language, speed]`. Dropping language from it, or dropping the voice-file removal, is caught.
- **Lock and job refusal (4):** disabling the lock refusal is caught. The real-CLI test shows `arthur reel` refused inside a job.
- **Names (5):** moving the 64-character limit is caught. `/`, `..` and uppercase are refused.
- **Hand-broken `spec.json` (6):** it is refused in one line.
- **Lockfile and budget (7):** `package-lock.json` gains only the two workspace entries, and `"reels-editor": 800` matches AR-D872.

F1 (the missing `arthur plugin new`) is not this branch's defect.

## Notes
- (risk) `packages/reels-editor/src/reel-command.ts:71-76`: Old voice files outlive the new spec. `voice.wav` and `words.json` are removed only after the new `spec.json` is renamed in. A crash in that gap leaves a new spec next to a voice that was made from the old one, and T3 or T4 would trust it. Removing them before `writeSpec` keeps the rule that `spec.json` is written last.
- (minor) `packages/reels-editor/docs/commands/reel.md:60`: Wrong refusal message for a bad name. The page says a bad name gets `refused: no reel <name>; …`. The code answers `refused: reel name "<name>": lowercase letters, digits and single dashes, at most 64, …`.
- (minor) `packages/reels-editor/src/reel-command.ts:71`: A `spec.json` that is a directory is not handled. `renameSync` fails with EISDIR after the copies are already kept, and nothing catches the error.
- (minor) `packages/reels-editor/src/reel-command.ts:119`: A folder with no `spec.json` (a reel cut off by a crash) cannot be dropped. `drop` answers `no reel <name>`, so only a new `spec` of the same name clears it.

## Checks (on 050afa5f)
- `node --import @arthur/core/testing --test "packages/reels-editor/test/**/*.test.ts"`: 11 tests, 11 pass, 0 fail.
- `node --import @arthur/core/testing --test test/structure.test.ts test/option-tables.test.ts`: 25 tests, 25 pass, 0 fail.
- `npm run check` (tsc): no errors.
- I did not run `npm run mutate` or `npm test`, as you instructed.
- I ran 15 mutations by hand, each with the reels-editor package tests and then restored with `git checkout -- <file>`; `git status` is clean afterwards.
  - **12 caught:** removing the temporary-copy cleanup, probing the original instead of the copy, dropping language from the voice part, dropping the voice-file removal, disabling the lock refusal, `name.length > 65`, removing the `break` after a refusal, `seconds >= maxSeconds`, removing `nice -n 10`, `scenes.length <= 21`, `speed > 0.5`, and removing the control-character check on titles.
  - **3 survived:** findings 1 to 3 above.

FAIL