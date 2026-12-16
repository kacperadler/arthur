# AR0796 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. my last `npm run mutate` run left a test's wrapper (pid 941100) and fake agent (pid 941400) running under `/tmp/arthur-test-opVcwi` once its time limit cut it

- Kind: fix
- Found by: 2026-12-16-review-23bcdac9 (review), 2026-12-16
- Where: `packages/core/src/wrapper.ts`
- What: I stopped both and removed that folder. This is test or mutate cleanup outside the range, not this branch's code.
- Status: deferred (client summary)
