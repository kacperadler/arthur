# AR0752 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. a lone `autopilot.budgetMaxUsd` from 1 up to just under 3 now refuses the start, where before it started with $1

- Kind: fix
- Found by: 2026-11-29-review-7806b24f (review), 2026-11-29
- Where: `packages/orchestration/src/orchestration-options.ts:79`
- What: That will break an owner's config that lowered only the cap, and the refusal does not say to set `autopilot.budgetUsd` too. Using the cap as the default when `budgetUsd` is unset would avoid both.
- Status: deferred (client summary)
