# AR0880 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. a broken `draft.json` in the project now surfaces only after the reel is deleted

- Kind: fix
- Found by: 2026-12-28-review-4a8202d3 (review), 2026-12-28
- Where: `packages/marketing-meta/src/meta-delete.ts:27`
- What: A kept id skips the draft scan that ran before the decision, so with draft 1 broken and the reel on draft 2, my probe used the decision, sent the `DELETE`, then threw `draft shop/1 is broken`. Draft 2 stayed `failed`. From the code, the base refused this order before the decision for a published reel. Repairing the draft and deleting again, on a new yes, recovers it.
- Status: deferred (client summary)
