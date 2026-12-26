# AR0874 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A merge whose `npm run check` failed still runs a failed `npm test` once more

- Kind: perf
- Found by: 2026-12-26-worker-236e748e (worker), 2026-12-26
- Where: `packages/delivery/src/merge-checks.ts`, the last statement of `mainChecks`
- What: `npm test` runs after a failed `npm run check`, and a failure with counts is run again, though main is reset whatever that second run says. It costs one more test run (12 min on 3 cores for Arthur, AR0578) and prints `run once more before main is reset`. Read from the code; the ticket's Scope gives this statement as it is, so it was not changed.
- Suggestion: skip the second run when an earlier check of the same merge failed. No change to what counts as a failed merge.
- Budget: 1
- Status: deferred (client summary)
