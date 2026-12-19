# AR0820 - Review 1

- Job: 2026-12-19-review-68bbbc86
- Branch: arthur/2026-12-19-worker-c3c58a52
- Commit reviewed: 46f1653d8527885b1f2d6f0201c93483dc195d0b
- Verdict: PASS

## Final message

I found nothing that blocks the merge. Every risk you listed holds up, and every point in the ticket's "Done means" is met. One gap, in the order of the final renames, goes under Notes.

As you asked, I did not run `npm run mutate` or the full `npm test` suite; I ran single test files and mutated the code by hand instead.

**The risks you listed:**
- **Refused before any ffmpeg call:** the missing-key check comes first at `reel-ffmpeg.ts:122`. The voice-files check and the key check follow at `:124-125`, ahead of the first tool call at `:135`, and `readSpec` runs no ffmpeg or ffprobe.
  - The tests cover each missing-key form (`render launch`, `--sheet` alone, `--key k`, a bare key), a wrong key, the key in capitals, each of the four inputs changed or removed, a media copy edited in place and a hand-edited `spec.json`.
  - They also assert no `[sound]` call ran and only the 5 sheets were made again.
  - Removing the key check (M1), the voice-files check (M2) or the missing-key refusal (M10) each fails `reel-render.test.ts`.
- **Temporary files and order:** outputs go to `.<pid>.reel.mp4`, `.<pid>.cover.jpg` and `.<pid>.watch.mp4`, and every error path removes them (`:157`).
  - The tests make each step fail in turn: encode, the six ffprobe mismatches, cover, watch, loudness, no loudness printed, and a hang killed after `timeoutSeconds`.
  - After each one, the earlier `reel.mp4` and `cover.jpg` are byte-identical and the folder holds exactly the expected files.
  - Removing the cleanup (M6) fails the test. On a timeout the core sends `SIGKILL`, and `nice` replaces itself with ffmpeg, so ffmpeg itself is killed.
- **ffprobe check:** the 1080x1920 test and the 0.25 s limit (`:142`) are tested at both ends: 3.75 and 3.25 s pass, 3.76 and 3.24 s are refused. A missing duration gives `NaN` and is refused. Changing `<=` to `<` (M5) or dropping the width test (M9) fails the tests.
- **loudnorm and ducking:** the exact filter graph is pinned in the tests. I ran the same audio chain with real ffmpeg 6.1 (a sine "voice", a 1.3 s bed looped with `-stream_loop -1`, a 4 s film):
  - it exited 0;
  - ffprobe showed 1080x1920, 4.000000 s;
  - `ebur128` read `I: -14.2 LUFS`.

  So the looped music does not hang the graph, and the fake ffprobe and `ebur128` output match the real shapes.
- **The meta line:** `--ai` is added when `spec.voice.file` is unset, which matches the spec type (`{ text }` is the speak voice, `{ file, text? }` a recording). The test covers text only, file with text, and file only; deciding by text instead (M4) fails.
- **`watch.mp4`:** at exactly 20 MiB none is made, at 20 MiB + 1 byte one is, and a later small render removes the old copy. Changing `>` to `>=` (M3) and keeping the old copy (M7) are both caught.
- **Line budget 836:** counted with the 160-character rule, the package is 758 lines at the base and exactly 836 at the tip, so the budget is the least this code needs. The change adds 78 lines (+76 `reel-ffmpeg.ts`, +2 `reel-command.ts`), under the plan's ~100 for T5. The raise is in the ticket's Decisions and no file is yellow (`reel-ffmpeg.ts` 172 by the rule, 161 raw).

The docs and scope match the ticket:
- both doc pages, the README Features line and the vision row are in;
- `arthur.config.example.ts` has its entry, with a test in the style speak's and docker's use;
- both "Asked by" cells in `docs/plugin-api.md` are filled;
- the studio is credited, with no file copied;
- the usage line, the "seven" verbs and the lock refusal list are updated;
- nothing stale is left in the repo.

## Notes
- (risk) packages/reels-editor/src/reel-ffmpeg.ts:151: renaming `reel.mp4` last is untested. Mutation M8, which renames it first (`[reel, cover, watch] : [reel, cover]`), passes both `reel-render.test.ts` and `reel-command.test.ts`. A test that makes the cover rename fail (`cover.jpg` turned into a folder) would catch it. Even in the current order, a failed `reel.mp4` rename leaves the new `cover.jpg` beside the old reel, so "the render before as they were" in `docs/commands/reel.md` is not exact for a failure at the rename step.
- (minor) packages/reels-editor/src/reel-ffmpeg.ts:127: the render rewrites `captions.ass` with the current `font` option, which the key does not cover. A font changed in the config between sheet and render changes the film even though the key still matches.
- (minor) packages/reels-editor/src/reel-command.ts:140: `render <name> --sheet ""` is refused as `the reel changed since sheet ; make a new sheet` rather than the missing-key message.

## Checks (all on 46f1653d)
- `npm run check`: tsc passed with no output.
- Single test files:
  - `reel-captions.test.ts`: 4/4 pass.
  - `reel-command.test.ts`: 9/9 pass.
  - `reel-ffmpeg.test.ts`: 9/9 pass.
  - `reel-render.test.ts`: 6/6 pass.
  - `reel-voice.test.ts`: 9/9 pass.
  - `reels-editor.test.ts`: 4/4 pass.
  - `test/structure.test.ts`: 20/20 pass; no reels-editor file is yellow.
- Hand mutations, each run against `reel-render.test.ts` and `reel-command.test.ts`, then restored with `git checkout`:
  - Caught, M1 to M7 and M9 to M15:
    - key check off;
    - voice-files check off;
    - `>=` 20 MiB;
    - `--ai` decided by text;
    - `< 0.25`;
    - no cleanup of temporary files;
    - old `watch.mp4` kept;
    - width check off;
    - missing-key refusal off;
    - missing-loudness refusal off;
    - cover taken at 0 s;
    - usage accepting only 2 words for `render`;
    - size always 0;
    - `-ac 2` dropped.
  - Survived, M8 only: renaming `reel.mp4` first (in Notes).
  - `git status` is clean afterwards.
- Line count with the 160-character rule: reels-editor is 758 lines at the base and 836 at the tip.
- Real ffmpeg check of the audio chain: exit 0, 1080x1920, 4.000000 s, -14.2 LUFS.

PASS