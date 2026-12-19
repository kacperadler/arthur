# AR0829 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. not checked on real speech

- Kind: fix
- Found by: 2026-12-19-review-50074b28 (review), 2026-12-19
- Where: `packages/reels-editor/src/reel-ffmpeg.ts:140`
- What: Every measurement is on voices made with ffmpeg; the worker reports that a click-train voice still lands near -15.4 to -15.8 LUFS. Re-render the first real reel to confirm the -15.3 LUFS case.
- Status: deferred (client summary)
