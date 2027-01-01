# AR0926 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. an intermittent test drops the child's stderr

- Kind: fix
- Found by: 2027-01-01-review-943e39d0 (review), 2027-01-01
- Where: `packages/core/test/spawn.test.ts:230`
- What: The worker saw "two arthur spawn processes at once…" fail once with only `exit 1`. The file is outside this range and my full run passed it, so the cause is unknown until stderr is in the rejection.
- Status: deferred (client summary)
