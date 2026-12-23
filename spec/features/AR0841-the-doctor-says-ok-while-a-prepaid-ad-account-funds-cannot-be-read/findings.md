# AR0841 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. `ads status` still tells the owner to make a new token for a missing MANAGE task

- Kind: ux
- Found by: 2026-12-23-worker-28709be4 (worker), 2026-12-23
- Where: `packages/marketing-meta/src/graph-api.ts:111`, printed by `packages/marketing-meta/src/meta-ads.ts` (`adsStatus`)
- What: when Meta refuses `funding_source_details` (error 10 or 200 to 299 but 270), `arthur meta ads status` prints `... the token lacks the MANAGE task on the ad account; generate the system user's token anew ... with it`, while the doctor's line now names the task assignment in Business Settings. A new token grants no task. This ticket kept the `ads status` output unchanged (its Scope's Out).
- Suggestion: print the doctor's next step in `ads status` too (`funds()` already holds both texts in `meta-ads.ts`); the other refusals stay.
- Budget: 1
- Status: deferred (client summary)
