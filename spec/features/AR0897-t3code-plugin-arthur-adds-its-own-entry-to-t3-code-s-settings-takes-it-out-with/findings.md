# AR0897 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The t3code plugin's line budget of 800 is likely too small for its last three tickets

- Kind: chore
- Found by: 2026-12-31-worker-a64c1c2b (worker), 2026-12-31
- Where: `test/structure.test.ts:65`
- What: after this ticket `packages/t3code/src` counts 587 lines, against 500 in the AR0894 plan's estimate for the same parts (server 110, read tools 150, thread detection 50, settings 110, plugin and command 80). The plan estimates 80 more for the board view and 200 for the hand-over, about 867 in all (an inference from those estimates). The settings part took 227 lines, not 110: the file is changed in place, so a key like `"1"` keeps its order and a long number its digits.
- Suggestion: AR0898 to AR0900 raise the budget to 900 when they need it, the reason in the ticket's Decisions. Out: a change now, while the package is within 800.
- Status: deferred (client summary)
