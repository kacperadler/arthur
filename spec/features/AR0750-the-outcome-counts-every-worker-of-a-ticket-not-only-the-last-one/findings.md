# AR0750 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. An earlier worker pruned before the merge drops out of the outcome's cost

- Kind: fix
- Found by: 2026-11-29-worker-703c4e8a (worker), 2026-11-29
- Where: `packages/delivery/src/merge-outcome.ts:57`
- What: the `- Cost:` worker figure sums the worker records `host.jobs.list()` still holds at the merge. A worker of the ticket pruned before it (`arthur prune <id>` on the earlier worker once a fresh one took over its branch) has no record left, so its cost is silently missing from the sum, as before AR0750. Reviews do not have this gap: delivery keeps a review's cost in its own record when its run ends (`<home>/delivery/reviews/<id>.json`).
- Suggestion: keep a worker's cost in delivery's own record when its run ends, as for reviews, and sum those at the merge; or have the prune refuse an unmerged ticket's worker. Rewriting merged outcomes stays out.
- Status: deferred (client summary)

## F2. A worker of the ticket still in a run at the merge adds only its cost so far

- Kind: fix
- Found by: 2026-11-29-review-43277f09 (review), 2026-11-29
- Where: `packages/delivery/src/merge-outcome.ts:57`
- What: the worker figure reads each worker record's `cost` at the merge. A worker of the same ticket still in a run then (a hand-back, or a second worker spawned by mistake) adds its partial cost, and outcome.md is never rewritten when it ends, so the figure stays too low. No test or doc covers it.
- Suggestion: name such a worker in the `- Cost:` line (or print `n/a`) when `host.jobs.running()` holds it, with a test row; stats keeps reading the line as it does.
- Status: deferred (client summary)
