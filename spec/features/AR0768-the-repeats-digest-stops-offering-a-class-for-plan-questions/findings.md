# AR0768 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The retro role sends a plan shape to a code default

- Kind: docs
- Found by: 2026-12-12-worker-d638d7b6 (worker), 2026-12-12
- Where: `packages/manage/roles/retro.md:20`, `packages/manage/criteria/retro.md:14`
- What: both say that where no class fits, the retro proposes a code default as a `Kind: chore` ticket instead. The digest now answers a plan shape `a plan question always goes to the owner (AR-D603): no class answers it`, and a code default cannot approve a plan either (approving a ticket stays the owner's call), so a retro following those lines may still propose one for the 58-ask `plan: approve / not yet` shape of this repository's log. AR0768's Scope keeps roles and procedures out.
- Suggestion: name the plan line beside `picks split: a code default` in both files as a shape that gets no proposal at all; nothing else changes.
- Status: deferred (client summary)
