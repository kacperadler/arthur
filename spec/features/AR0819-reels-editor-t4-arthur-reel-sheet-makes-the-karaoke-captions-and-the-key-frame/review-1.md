# AR0819 - Review 1

- Job: 2026-12-19-review-c26fe802
- Branch: arthur/2026-12-19-worker-d382a8ab
- Commit reviewed: 8f6197702a8c6cf45b728faa0dccb87fc5a61f1f
- Verdict: PASS

## Final message

No blocking findings. Every Done means point in the ticket shows up in the diff and is covered by a test.

Each risk you asked about was checked against the real ffmpeg 6.1.1 with Montserrat, by driving `reelCommand` through a throwaway host in `/tmp` (since removed):

- **Escaping the captions path:** with the reels folder named `o'brien: a, b`, `back\slash` and `x [y];z`, `arthur reel sheet` made `sheet.jpg` each time, and ffmpeg found `captions.ass` under each path. The double escaping in `quote` (`reel-ffmpeg.ts:24`) holds for `' : , [ ] ; \` and the space. I viewed one sheet: Polish letters, accent fill, the title at the top, time labels, 5 frames in one row.
- **Stale or missing voice:** a missing `voice.wav`, a `words.json` made for another voice part, a broken one, one over `maxSeconds`, and a `spec.json` edited by hand are all refused before ffmpeg runs or any file is written. Disabling the `existsSync(voice)` guard fails a test.
- **Cleanup on failure or timeout:** the old `sheet.jpg` is removed before ffmpeg runs, and the temporary file is removed in `catch`. Removing either line fails a test. On a timeout the core runner sends SIGKILL (`job-machine.ts:107`), and `nice` replaces itself with ffmpeg, so the killed ffmpeg can't write the temporary file after it is removed.
- **Key over every input:** dropping `spec.json`, the media copies or `voice.wav` from `reelKey` fails a test each time. The font not being in the key is already F1 in `findings.md`.

Leaving `reelKey` in `reel-spec.ts` and exporting `current` from `reel-voice.ts` goes beyond the ticket's Scope In. That is fine: the worker's message gives the reasons, and the plan puts the key in `reel-spec.ts`.

## Notes
- (bug) packages/reels-editor/src/reel-ffmpeg.ts:50: a `%` in the reels folder path breaks the sheet. A picture input has no `-pattern_type none`, so ffmpeg's image reader treats `%` as a file-number pattern. With a folder named `pct %{pts}`, real ffmpeg failed with `Error during demuxing: Input/output error`, so the command refused with `ffmpeg: Conversion failed!`. Outside this range, `arthur reel spec` (T2's ffprobe step) also refuses a folder named `pct %d`.
- (risk) packages/reels-editor/src/reel-ffmpeg.ts:65-69: the sheet removes the old `sheet.jpg` only after its refusals have passed. Once `arthur reel spec` replaces the spec, a refused `sheet` (stale voice, no time left for a scene) leaves the earlier `sheet.jpg` and `captions.ass` in place. Only T5's key check stops a render from using them.
- (minor) packages/reels-editor/src/reel-ffmpeg.ts:80-83: the key is computed after the sheet is renamed into place. If `reelKey` throws (for example `voice.wav` is a directory), the command prints "sheet made", then refuses with exit 1 and keeps `sheet.jpg`. Computing the key before ffmpeg runs would avoid this.
- (minor) packages/reels-editor/src/reel-ffmpeg.ts:31: `Math.floor` on the share drops up to `rest - 1` frames at the end of the voice. The worker tests this on purpose ("a share's odd frame dropped"), so the last caption can run past the end of the film by a few frames.

## Checks (all on 8f6197702a8c6cf45b728faa0dccb87fc5a61f1f)
- **Type check:** `npm run check` passed.
- **Test files, each run alone:**
  - `reel-captions.test.ts`: 4/4 pass.
  - `reel-command.test.ts`: 9/9 pass.
  - `reel-ffmpeg.test.ts`: 9/9 pass.
  - `reel-voice.test.ts`: 9/9 pass.
  - `reels-editor.test.ts`: 3/3 pass.
  - `test/structure.test.ts`: 20/20 pass.
- **Not run:** the full `npm test` and `npm run mutate`. You said to run single test files and never `npm run mutate` on the host.
- **Hand mutations:** 18, each restored with `git checkout`, and all 18 caught (1 to 3 failing tests each):
  - remove `rmSync(sheet)`;
  - remove the `rmSync(temporary)` in `catch`;
  - skip the `voice.wav` check;
  - change `share < 1` to `share < 0`;
  - include the first scene's start as a cut;
  - drop `:` from the first escaping level;
  - remove `tpad`;
  - remove the clip's `fps`;
  - rename the sheet to the wrong name;
  - accept exit 187;
  - change `> PAUSE_MS` to `>=`;
  - remove the sentence-end break;
  - allow 19 characters;
  - stop stripping `{ } \`;
  - change the 130/130 margins;
  - leave `voice.wav`, the media or `spec.json` out of the key (three mutations).
- **Real ffmpeg 6.1.1:** results as described above; the `%` case fails as in the first note.
- **Clean tree:** `git status --short` is empty afterwards.

PASS