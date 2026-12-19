# AR0819 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The sheet's key does not cover the font option

- Kind: fix
- Found by: 2026-12-19-worker-d382a8ab (worker), 2026-12-19
- Where: `packages/reels-editor/src/reel-spec.ts` (`reelKey`)
- What: the key is sha256 over `spec.json`, the media copies, `voice.wav` and `words.json`, as the plan and the ticket say. The captions are drawn in the plugin's `font` option, which is in none of them: change `font` in `arthur.config.ts` after `arthur reel sheet`, and T5's `arthur reel render --sheet <key>` would take the old key and render captions in another font than the owner saw. The same holds for a change of the plugin's own code between the sheet and the render.
- Suggestion: T5 hashes `captions.ass` too (it holds the font and every caption and title as drawn), or the font name; leave the code version out.
- Status: deferred (client summary)

## F2. arthur doctor checks only the ass filter, while the sheet also needs drawtext, zoompan and tile

- Kind: fix
- Found by: 2026-12-19-worker-d382a8ab (worker), 2026-12-19
- Where: `packages/reels-editor/src/reel-tools.ts`
- What: `arthur reel sheet` labels each key frame with `drawtext` (needs ffmpeg built with libfreetype) and uses `zoompan`, `tpad`, `select` and `tile`. The doctor line `ffmpeg` looks for `ass` alone in `ffmpeg -filters`, so an ffmpeg without libfreetype passes the doctor and fails at the sheet with ffmpeg's own `No such filter: 'drawtext'`. Ubuntu's ffmpeg 6.1.1 on this server has all of them (`ffmpeg -filters`, 2026-12-19).
- Suggestion: the doctor line checks `drawtext` beside `ass`, both from the same `ffmpeg -filters` output.
- Status: deferred (client summary)

## F3. The reels-editor line budget leaves 42 lines for T5

- Kind: chore
- Found by: 2026-12-19-worker-d382a8ab (worker), 2026-12-19
- Where: `test/structure.test.ts` (`"reels-editor": 800`)
- What: after T4 the package's source counts 758 lines by the 160-character width rule (reel-voice.ts 176, reel-spec.ts 159, reel-command.ts 150, reel-ffmpeg.ts 96, reel-captions.ts 71, reels-editor.ts 57, reel-tools.ts 49). The plan gave T5 about 100 lines (render, cover, watch copy, the `render` verb).
- Suggestion: T5's ticket decides a raise of about 60 lines, or a split that saves them, before its worker starts.
- Status: deferred (client summary)

## F4. a `%` in the reels folder path breaks the sheet

- Kind: fix
- Found by: 2026-12-19-review-c26fe802 (review), 2026-12-19
- Where: `packages/reels-editor/src/reel-ffmpeg.ts:50`
- What: A picture input has no `-pattern_type none`, so ffmpeg's image reader treats `%` as a file-number pattern. With a folder named `pct %{pts}`, real ffmpeg failed with `Error during demuxing: Input/output error`, so the command refused with `ffmpeg: Conversion failed!`. Outside this range, `arthur reel spec` (T2's ffprobe step) also refuses a folder named `pct %d`.
- Status: deferred (client summary)

## F5. the sheet removes the old `sheet.jpg` only after its refusals have passed

- Kind: fix
- Found by: 2026-12-19-review-c26fe802 (review), 2026-12-19
- Where: `packages/reels-editor/src/reel-ffmpeg.ts:65-69`
- What: Once `arthur reel spec` replaces the spec, a refused `sheet` (stale voice, no time left for a scene) leaves the earlier `sheet.jpg` and `captions.ass` in place. Only T5's key check stops a render from using them.
- Status: deferred (client summary)
