# AR0746 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A hand-back refused at a ticket's cap waits forever and tells nobody

- Kind: fix
- Found by: 2026-12-28-worker-2bc224b7 (worker), 2026-12-28
- Where: `packages/delivery/src/hand-back.ts` (`step`), `packages/resources/src/feature-guard.ts:16-20`
- What: read from the code, not reproduced. A ticket at its `perFeature` or `caps` money or time cap refuses the hand-back's continue or review as `refused by resources: <id>: ...`. `step` keeps every refusal that is not `core`'s or delivery's own, so the hand-back is tried at each run's end and `room-back`, is refused each time (the ticket's spending does not go down), and no `coordinator-message` says so.
- Suggestion: end such a hand-back and tell the worker's owner, as a spent pre-approved budget does; delivery must learn that the refusal is one no wait lifts without reading resources' wording.
- Status: deferred (client summary)
