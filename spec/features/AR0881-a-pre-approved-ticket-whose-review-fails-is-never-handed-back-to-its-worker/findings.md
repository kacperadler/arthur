# AR0881 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A hand-back orchestration refuses for a Plan line still waits without a word

- Kind: fix
- Found by: 2026-12-28-worker-55f30bb3 (worker), 2026-12-28
- Where: `packages/delivery/src/hand-back.ts:71`
- What: read in the code, not run. Any refusal by a plugin but the core and delivery keeps the step and tells nobody. Orchestration refuses a worker's continue on a `- Plan: yes` ticket whose `plan.md` at HEAD is no longer the approved one (`unplanned`, `packages/orchestration/src/plans.ts`), which no freed slot lifts: a plan replaced or a `## Decisions` approval removed while the review ran would leave the hand-back at `continue` for ever.
- Suggestion: end the hand-back and tell the worker's owner on a refusal no freed slot lifts, for example by keeping the step only for the refusals of `maxAgents`, room and a due restart, told apart by something other than their words. Out: the budget rule of this ticket, and AR0746's retry for room.
- Status: deferred (client summary)
