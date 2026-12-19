# AR0819 - Outcome

- Merged: 2026-12-19, `ff243b75`
- Branch: arthur/2026-12-19-worker-d382a8ab
- Reviews: review-1.md PASS
- Cost: worker $4.59, reviews $1.45; review rounds 1

## What went in

- packages/reels-editor/src/reel-captions.ts: splits the voice's words into chunks of at most 3 words and 18 characters, breaking at sentence ends and pauses over 0.3 s, and writes the ASS file with `\k` fill in the accent colour, top titles, 130/130 margins and `{ } \` stripped.
- packages/reels-editor/src/reel-ffmpeg.ts: `arthur reel sheet`: scene frame counts, key frames (middles and cuts, at most 12), the film graph (cover, zoom, clips at 30 fps with no audio, concat, escaped `ass` path), and the 6-per-row tiled `sheet.jpg` made under `nice` via a temporary name; prints the paths and the key.
- packages/reels-editor/src/reel-spec.ts: adds `reelKey`, 12 hex characters of sha256 over the spec, media copies, voice and words.
- packages/reels-editor/src/reel-voice.ts: exports `current` so the sheet can tell whether the voice was made for the spec.
- packages/reels-editor/src/reel-command.ts: adds the `sheet` verb (usage line, word count, the lock) and an updated header comment.
- packages/reels-editor/src/reels-editor.ts: header comment names AR0819 and the sheet.
- packages/reels-editor/docs/commands/reel.md: usage, example, the `sheet` entry, a "The sheet" section with its refusals, and the lock and missing-reel lines updated.
- packages/reels-editor/docs/reels-editor.md: "Built so far" covers T4; the ffmpeg doctor line names the sheet.
- packages/reels-editor/test/reel-captions.test.ts: chunk limits (3 words, 18 against 19 characters, 0.3 against 0.31 s and the millisecond rounding), sentence ends, the exact ASS output, captions none, and clamps for overlapping words.
- packages/reels-editor/test/reel-ffmpeg.test.ts: filter-path escaping checked against a model of ffmpeg's token parser, scene frames and the no-time refusal, key frames capped at 12, the exact graph, the sheet command's argv and output, tile layouts, refusals without a current voice, failure and timeout leaving no sheet, the key stable on a repeat and changed by each input, and the lock.
- packages/reels-editor/test/reel-command.test.ts: the usage line and wrong-word-count rows include `sheet`.
- spec/features/AR0819-reels-editor-t4-arthur-reel-sheet-makes-the-karaoke-captions-and-the-key-frame/findings.md: F1 (key and font), F2 (doctor filters), F3 (line budget for T5).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2171/2244 passed.

## Left open

- Deferred (client summary): F1. The sheet's key does not cover the font option
- Deferred (client summary): F2. arthur doctor checks only the ass filter, while the sheet also needs drawtext, zoompan and tile
- Deferred (client summary): F3. The reels-editor line budget leaves 42 lines for T5
- Deferred (client summary): F4. a `%` in the reels folder path breaks the sheet
- Deferred (client summary): F5. the sheet removes the old `sheet.jpg` only after its refusals have passed
