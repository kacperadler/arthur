# AR0818 - Review 1

- Job: 2026-12-19-review-9baf95e7
- Branch: arthur/2026-12-19-worker-c424415b
- Commit reviewed: 5c15babb61584176765f32714e3fad33a65ad07d
- Verdict: PASS

## Final message

No blocking findings. The branch does what AR0818 asks, end to end. Every Done-means point has a test, and every key mutation I tried by hand was caught. Following your instruction, I did not run `npm run mutate` or the full `npm test`.

**The risks you named, checked against the code:**
- **Word alignment** (`reel-voice.ts:43-95`): edit distance on lower-cased words with only letters and digits kept.
  - Two script words heard as one share its time by their letters; one word heard as two takes both. The planner's "light up word" heard as "lie upward" is tested and comes out as light@0.21, up@0.5, word@0.7.
  - A script that matches nothing heard: a pair costs 2, the same as a dropped word plus a filler, so on a tie the script word takes the heard word's time ("cat"/"dog" row). Neighbours that overlap give a zero-length gap, never a negative one (`Math.max`).
  - An empty transcript, or one of punctuation only, is refused before alignment (`reel-voice.ts:139-140`).
- **`maxSeconds`** (`reel-voice.ts:134`): checked after ffprobe and before the rename and before listen. The test shows listen is not called and nothing is left. A kept voice is also checked again against the current `maxSeconds` (`current`, line 112).
- **Temporary name, then rename:** `.voice.<pid>.wav` is renamed to `voice.wav`, and `.words.json.<pid>` to `words.json`. `words.json` is removed first, and `voice.wav` and the temporary file are removed on any failure.
- **One-reel lock:** `voice` runs inside `takeLock` (`reel-command.ts:131-136`). `reel-command.test.ts` covers the busy refusal.
- **`{ file, text }` (AR-D881):** a recording with text aligns the script to it (test: "Hello up word." gives up@0.7, word.@0.83). Without text, the heard words are used. In both cases speak is never asked.

## Notes
- (minor) packages/reels-editor/docs/commands/reel.md:80: the heading over the refusals says "voice.wav and words.json removed", but its last bullet (no reel, broken `spec.json`) removes nothing, and neither does a lock refusal. ffmpeg's bare `exited with code N` is not listed among the ffmpeg refusals.
- (risk) packages/reels-editor/src/reel-voice.ts:121,142: a run killed mid-way leaves `.voice.<pid>.wav`, and a failed `writeFileSync` leaves `.words.json.<pid>`. Neither the next `voice` (different pid) nor `spec`'s `COPY` cleanup removes them; only `drop` does.
- (minor) packages/reels-editor/src/reel-voice.ts:99: `ask` adds `listen.transcribe: ` before listen's own argument errors, which already start with that name, so it would appear twice. Not reachable with the arguments `make` passes.
- (minor) packages/reels-editor/test/reel-voice.test.ts: the worker reported two `npm run mutate` survivors. I agree both are harmless. Moving the start cost from 0 to -1 shifts every path's cost equally, so the chosen alignment cannot change. The other is help-text wording.

## Checks (all on 5c15babb)
- `node --import @arthur/core/testing --test packages/reels-editor/test/reel-voice.test.ts`: 9 pass, 0 fail.
- The same for `packages/reels-editor/test/reel-command.test.ts`: 9 pass, 0 fail. `packages/reels-editor/test/reels-editor.test.ts`: 3 pass, 0 fail. This matches the worker's 21 package tests.
- `node --import @arthur/core/testing --test test/structure.test.ts`: 20 pass, 0 fail. `reel-voice.ts` has 170 lines and `reel-command.ts` 141, both green.
- `npm run check` (tsc): no errors.
- Hand mutations on `reel-voice.ts`, each run against `reel-voice.test.ts` and each caught, then restored with `git checkout`:

| Mutation | Tests failed |
|---|---|
| Join penalty removed | 1 |
| Pair cost taken once instead of twice | 1 |
| `<` changed to `<=` (which move wins a tie) | 1 |
| Punctuation-only heard words not filtered out | 2 |
| Kept voice ignores `maxSeconds` | 1 |
| `words.json` not removed first | 1 |
| Overlap guard removed | 1 |
| Even split instead of by letters | 2 |
| A recording without text aligned anyway | 1 |

- Not run, on your instruction: `npm run mutate` and the full `npm test`.

PASS