# AR0835 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The line budget has 78 lines left for T4, not the 108 the final message says

- Kind: fix
- Found by: 2026-12-23-review-74e719e7 (review), 2026-12-23
- Where: `packages/umami/src/umami-reads.ts:11`
- What: `wc -l` gives 542, but `test/structure.ts` counts by width (a line over 160 characters counts more than once), which gives 572 of 650. The plan estimates T4 at about 80 lines, so it may need a budget raise.
- Status: deferred (client summary)
