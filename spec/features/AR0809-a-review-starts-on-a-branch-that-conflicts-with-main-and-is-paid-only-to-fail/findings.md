# AR0809 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. merge-tree failure counts as "no conflict"

- Kind: fix
- Found by: 2026-12-18-review-ace06764 (review), 2026-12-18
- Where: `packages/delivery/src/review-command.ts:116`
- What: Any exit other than 1 (128 on unrelated histories or missing objects, 129 on a Git without `--write-tree`, or a call that fails to start) lets the paid review start with no word. No test covers it: mutating `=== 1` to `!== 0` would pass the tests.
- Status: deferred (client summary)
