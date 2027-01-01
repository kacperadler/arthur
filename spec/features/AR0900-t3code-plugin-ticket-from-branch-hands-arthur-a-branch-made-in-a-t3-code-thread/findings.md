# AR0900 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The vision's t3code row does not say the plugin is built

- Kind: docs
- Found by: 2027-01-01-worker-f355b7b6 (worker), 2027-01-01
- Where: `spec/vision.md:99`
- What: The table of plugins says `| t3code (named) | later | ...`. With AR0900 the last of its roadmap entries, 136 to 141, is built; the umami row says `later, built (AR0831's plan)` in the same case. The vision is the owner's, so this branch leaves it.
- Suggestion: `| t3code (named) | later, built (AR0894's plan) | ...`, the rest of the row as it is, on the owner's word.
- Status: deferred (client summary)

## F2. Uncommitted changes go unseen while the thread's worktree is mid-rebase or detached

- Kind: fix
- Found by: 2027-01-01-review-9ca0ec2a (review), 2027-01-01
- Where: `packages/t3code/src/branch.ts:38`
- What: Git then lists no worktree for the branch, so `at` falls back to the main checkout and the thread's `git status` is never asked. With a conflicted rebase and a new uncommitted file, the tool still answered `AC0001 planning, from t3/x at af18c02`. The same happened on a detached HEAD. Nothing is lost, but the ticket takes the branch's old tip without a warning.
- Status: deferred (client summary)

## F3. A failed `update-ref` leaves a half-made ticket

- Kind: fix
- Found by: 2027-01-01-review-9ca0ec2a (review), 2027-01-01
- Where: `packages/t3code/src/hand-over.ts:43`
- What: `board.create` runs before `keepTip`, so with a locked ref the tool refused, yet `AC0001` stayed on the board in `planning`. It had only the template's text, and no coordinator message was sent.
- Status: deferred (client summary)

## F4. One missing `ticket.md` of an open hand-over blocks every later hand-over in that repository

- Kind: fix
- Found by: 2027-01-01-review-9ca0ec2a (review), 2027-01-01
- Where: `packages/t3code/src/hand-over.ts:74`
- What: With AC0001's file removed, handing over another branch was refused with a bare `ENOENT: no such file or directory, open '.../ticket.md'`.
- Status: deferred (client summary)
