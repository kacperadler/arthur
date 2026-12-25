# AR0852 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. Scenes without seconds drop the share's odd frames, cutting the voice's end with no word

- Kind: fix
- Found by: 2026-12-25-worker-ec14ad44 (worker), 2026-12-25
- Where: `packages/reels-editor/src/reel-ffmpeg.ts` (`cuts`, `Math.floor(left / rest)`)
- What: with two or more scenes without `seconds`, each gets `floor(left / rest)` frames, so the film ends up to `rest - 1` frames before the voice does: 1 frame for 2 such scenes, up to 19 frames (0.63 s) for 20. `cuts([scene(), scene()], 1.1)` gives 32 frames for a voice of 33 (`reel-ffmpeg.test.ts`, "a share's odd frame dropped"). `arthur reel sheet` and `render` print nothing then: AR0852's line is only for scenes that all give their seconds.
- Suggestion: give the odd frames to the first scenes without `seconds`, one each, so the film holds the voice's frames; no new line needed.
- Status: deferred (client summary)
