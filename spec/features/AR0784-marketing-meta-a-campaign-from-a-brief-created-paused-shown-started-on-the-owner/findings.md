# AR0784 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision's marketing-meta row still calls the campaigns "later (126 to 129)"

- Kind: docs
- Found by: 2026-12-15-worker-9a77ea2e (worker), 2026-12-15
- Where: `spec/vision.md:78`
- What: the marketing-meta row says "the campaigns later (126 to 129)"; this branch builds 126 (create, show, discard, start on the owner's word), so only 127 to 129 are still later. The vision is the owner's file, so the worker left it.
- Suggestion: say the campaigns from a brief are in (roadmap 126) and the ads' stats, changes and judging come later (127 to 129).
- Budget: 0.1
- Status: deferred (client summary)
