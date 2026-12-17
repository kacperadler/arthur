# AR0786 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. if more than one check returns a function and a later one throws, the earlier ones have already run, so their spend stays on a spawn that never started

- Kind: fix
- Found by: 2026-12-16-review-86f1cead (review), 2026-12-16
- Where: `packages/core/src/spawn-check.ts:28`
- What: `jobs.test.ts` treats this as intended. Today only orchestration returns a function, so it can't happen yet; it matters once a second plugin does.
- Status: deferred (client summary)

## F2. the decision is spent before the worktree and job record exist, so a failure after the checks (for example, making the worktree) still uses it up

- Kind: fix
- Found by: 2026-12-16-review-86f1cead (review), 2026-12-16
- Where: `packages/core/src/spawn-check.ts:28`
- What: The worker says so in the final message; it is outside the ticket's Done means.
- Status: deferred (client summary)
