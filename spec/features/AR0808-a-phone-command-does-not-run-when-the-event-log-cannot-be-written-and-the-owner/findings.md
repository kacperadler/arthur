# AR0808 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. the "two arthur spawn processes at once" test looks flaky

- Kind: fix
- Found by: 2026-12-18-review-c8336b6e (review), 2026-12-18
- Where: `packages/core/test/spawn.test.ts:229`
- What: It starts three `arthur spawn` children at once and rejects with only `exit ${code}`, dropping stderr. The worker saw it fail once in the full suite and pass on a rerun; alone it passes 17/17. This branch doesn't touch it.
- Status: deferred (client summary)
