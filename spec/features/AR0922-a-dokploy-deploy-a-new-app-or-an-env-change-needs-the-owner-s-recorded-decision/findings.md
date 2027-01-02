# AR0922 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. an agent that changes `ARTHUR_ORCHESTRATION_FOLDER` passes as the owner's terminal

- Kind: security
- Found by: 2027-01-01-review-736ddd66 (review), 2027-01-02
- Where: `packages/dokploy/src/dokploy-decision.ts:15`
- What: With the variable set to `/nowhere`, `arthur dokploy deploy` went out with no decision in my run. `arthur coordinator --help` already calls this session check "a check against a slip, not a boundary", but the section "The owner's decision" in `packages/dokploy/docs/commands/dokploy.md` does not say so. The base let every such write through, so nothing got weaker.
- Status: deferred (client summary)
