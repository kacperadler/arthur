# AR0883 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A job that has not written its cost yet can put its ticket at the money cap for a moment

- Kind: fix
- Found by: 2026-12-29-worker-439bf9c2 (worker), 2026-12-29
- Where: `packages/resources/src/feature-caps.ts` (`spentOn`), `packages/core/src/run-record.ts` (`save("cost", ...)`)
- What: read in the code, not run. A job without a `cost` file counts as its whole budget, and the file is written after the agent's first message, so another job of the same ticket that has just started counts at its full budget until then. A spawn or continue refused at the cap in that moment would pass a little later. Since AR0883 a hand-back refused then ends and its worker's owner is told, where before it was tried again.
- Suggestion: count a job in a run without a `cost` file apart, and answer `refusal.lasting` with false when only such a job takes the ticket to its cap. Out: a job that ended without its cost, which keeps counting as its whole budget.
- Status: deferred (client summary)
