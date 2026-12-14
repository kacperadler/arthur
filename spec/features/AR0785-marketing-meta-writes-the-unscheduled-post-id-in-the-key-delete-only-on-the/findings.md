# AR0785 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. unschedule never checks that `state.id` is on the project's Page

- Kind: fix
- Found by: 2026-12-15-review-27427a00 (review), 2026-12-15
- Where: `packages/marketing-meta/src/meta-writes.ts:88-93`
- What: The owner sees the id in the key he approves, so his yes still covers exactly that post, but a mistyped approval of an off-Page id would go through.
- Status: deferred (client summary)
