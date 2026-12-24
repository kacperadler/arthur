# AR0839 - Review 1

- Job: 2026-12-24-review-ed8cefb1
- Branch: arthur/2026-12-24-worker-f000fc87
- Commit reviewed: cf832f73168c01ce3d028ff171167bdcc8abb761
- Verdict: PASS

## Final message

No blocking findings. The diff meets every Done means point of the ticket and the plan's T2, except recording the budget raise under Decisions, which is left to the coordinator (first note).

- **Option:** `engine` defaults to `piper`. Any value other than `piper` or `chatterbox` is refused at load.
- **Asking speak:** `speak.say` gets `engine: "chatterbox"` only when the option says so.
- **Keeping voices:** a Piper `words.json` keeps its old form, so existing reels stay valid. A voice from text is made again when the engine changes; a recording ignores the engine.
- **Other engine's voice:** `sheet` and `render` share `timing()`, which refuses a voice made by the other engine.
- **Docs:** `reels-editor.md`, `reel.md`, `docs/plugin-api.md` and `arthur.config.example.ts` match the code. I found no stale line in the README, vision or roadmap.
- **`CHANGELOG.md`:** leaving it out departs from the plan's file list, and the reason given holds. Its header says a hand edit is overwritten at the next merge.

## Notes

- (minor) test/structure.test.ts:52: budget raise not yet in the ticket. The raise from 843 to 849 has to be recorded under AR0839's Decisions, as its Done means asks. The worker left this to the coordinator and said so.
- (minor) packages/reels-editor/src/reel-command.ts:77: message can mislead after an engine change. `arthur reel spec` still prints `its voice part is unchanged: voice.wav and words.json kept` for a voice the new engine will not accept. `voice` then makes it again and `sheet` refuses it, so no wrong voice gets through. The worker disclosed this.
- (minor) packages/reels-editor/test/reel-voice.test.ts:195: only `sheet` is tested against the other engine's voice. `render`'s refusal, documented at reel.md:142, relies on the shared `timing()` and has no test of its own.

## Checks (on cf832f73)

- **`npm run check`:** `tsc` printed no errors.
- **`npm test`:** 2356 tests, 2290 passed, 0 failed, 66 skipped. The skip reasons shown are no systemd user manager or no Unix socket in this sandbox. The counts match the worker's.
- **`npm run mutate`:** 43 mutants, 40 caught, 3 survived, none cut by time. None of the three is a missing test of a key behavior:
  - `reel-command.ts:72` reverted to the base is equivalent: both sides use the same engine, so the comparison cannot change.
  - `reels-editor.ts:29`, "10 times" changed to 9 and to 11, only edits description text.
- **Hand mutations:** 9 of 9 caught by `reel-voice`, `reels-editor` and `reel-render` tests, each restored:
  - a recording marked as Chatterbox, with and without a script (2 mutations);
  - the engine also passed for Piper;
  - the voice part always written as Piper's;
  - the kept voice always compared as Piper's;
  - `timing()` ignoring the engine;
  - `--ai` dropped for Chatterbox;
  - any string accepted as an engine;
  - the default changed to `chatterbox`.
- **Line budget:** `packages/reels-editor/src` measures 849 by the 160-character rule, equal to the new budget. The largest file has 171 lines, so all are green.
- **Real CLI in a temporary folder, with the real speak plugin (folder removed):**
  - `arthur config check` accepted no option, `piper`, `chatterbox` and `undefined`.
  - It refused `say` with `reels-editor.engine: expected piper or chatterbox, got "say"`, exit code 1.
  - `arthur reel --help` shows the Chatterbox lines.
  - `arthur reel voice` with `engine: "chatterbox"` and no speak option was refused with speak's own line, as the doc says.
- **Not run:** the worker's throwaway end-to-end script, which was not committed, and the real model, which is the coordinator's smoke run after the merge.

PASS