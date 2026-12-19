# AR0820 - Outcome

- Merged: 2026-12-19, `a28bf559`
- Branch: arthur/2026-12-19-worker-c3c58a52
- Reviews: review-1.md PASS
- Cost: worker $7.92, reviews $1.24; review rounds 1

## What went in

- README.md: has a reels-editor Features line; the last two "Read more" bullets are joined to stay within 120 lines.
- arthur.config.example.ts: imports `reelsEditor` and enables it with `font`, `maxSeconds` and `timeoutSeconds` at their defaults, with a comment.
- docs/plugin-api.md: the "Asked by" cells of `speak.say` and `listen.transcribe` name reels-editor (`arthur reel voice`, through `collect`).
- packages/reels-editor/docs/commands/reel.md: usage with `render`, an example, sections for the render, the coordinator's steps and the rules borrowed from the MIT szyman-reel-studio (credited, no file copied), refusals updated, "these seven" verbs.
- packages/reels-editor/docs/reels-editor.md: describes all five tickets including the render, and what ffmpeg must have for it.
- packages/reels-editor/src/reel-command.ts: the `render <name> --sheet <key>` verb, with `render <name>` without its key passed on to be refused; usage line and header comment updated.
- packages/reels-editor/src/reel-ffmpeg.ts: `reelRender` (key check, encode, ffprobe check, cover, watch copy over 20 MiB, ebur128 loudness, the meta line); `tool`, `timing` and `writeCaptions` shared with `reelSheet`.
- packages/reels-editor/src/reels-editor.ts: header comment covers T2 to T5 and the render.
- packages/reels-editor/test/reel-command.test.ts: the usage row matches the new usage line and covers `render` with the wrong count of words.
- packages/reels-editor/test/reel-ffmpeg.test.ts: the fake ffmpeg refuses an output that is not an absolute path.
- packages/reels-editor/test/reel-render.test.ts: new render tests (argv, music mix, `watch.mp4` at exactly 20 MiB and at 20 MiB + 1 byte, `--ai`, missing and stale key refused before ffmpeg, the lock, each failing step and a timeout leaving the earlier reel whole, the 0.25 s limit at both ends).
- packages/reels-editor/test/reels-editor.test.ts: tests that `arthur.config.example.ts` gives `reelsEditor` every option at its default.
- spec/features/AR0820-reels-editor-t5-arthur-reel-render-makes-the-mp4-only-for-the-sheet-the-owner/findings.md: new, with findings F1 to F3.
- spec/vision.md: a reels-editor row in the plugin table.
- test/structure.test.ts: the reels-editor line budget goes from 800 to 836.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2178/2251 passed.

## Left open

- Deferred (client summary): F1. A voice longer than the scenes' own seconds is cut at the film's end without a word
- Deferred (client summary): F2. The printed `arthur meta draft new` line breaks on a path with a space
- Deferred (client summary): F3. The diagrams do not show the reels-editor plugin
- Deferred (client summary): F4. renaming `reel.mp4` last is untested
