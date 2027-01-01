# AR0910 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A failed Git call reads as "nothing changed"

- Kind: fix
- Found by: 2027-01-01-review-d6cfa52e (review), 2027-01-01
- Where: `packages/delivery/src/fix-diff.ts:27`
- What: `fullRound` never sees Git's exit status, so an empty answer from `diff-tree` allows a short check. I confirmed this with a fake Git whose `diff-tree` returns nothing. The reviewer still reads the whole diff, and I know of no ordinary case where that call fails after `merge-base` succeeded.
- Status: deferred (client summary)

## F2. Two file names can be confused

- Kind: fix
- Found by: 2027-01-01-review-d6cfa52e (review), 2027-01-01
- Where: `packages/delivery/src/fix-diff.ts:35`
- What: If a fix adds code in `src/<byte 0xFF>.ts` and a `//` line in a file really named `src/U+FFFD.ts`, Git shows the second file's lines for both, and the code gets a short check. I confirmed it in a temporary repository. It takes deliberately chosen names, and the reviewer still sees the code in the diff.
- Status: deferred (client summary)
