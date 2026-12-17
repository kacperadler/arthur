# AR0799 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. `disk.reclaim` runs before the alert with no time limit

- Kind: fix
- Found by: 2026-12-17-review-d55abc14 (review), 2026-12-17
- Where: `packages/resources/src/disk-watch.ts:116`
- What: A reclaim of a million file slots, which the code's own comment says takes minutes, holds the alert back for that long. The plan sets this order and the earlier review left it as a note; it is noted again because the ticket has no `findings.md`.
- Status: deferred (client summary)
