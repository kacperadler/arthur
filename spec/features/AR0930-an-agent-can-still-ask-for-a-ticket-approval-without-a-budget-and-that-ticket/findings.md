# AR0930 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A `Ticket:` path with `..` starts a worker on a ticket the owner has not approved

- Kind: security
- Found by: 2027-01-02-worker-53e26c26 (worker), 2027-01-02
- Where: `packages/core/src/board-jobs.ts:21`
- What: The core checks the status of the ticket a path is written in, not of the one it leads to. With SH0001 `planned` and SH0002 `planning`, a spawn from the coordinator's session with `Ticket: ./spec/features/SH0001-cart/../SH0002-logo/ticket.md` starts, where `Ticket: spec/features/SH0002-logo/ticket.md` is refused (`SH0002 is planning, which cannot move to in-progress`). `./spec/features/SH0001-cart/../../../README.md`, a file of no ticket, starts too. Only a path that starts with `./` gets this far: Git finds no other path with `..` at HEAD. AR0930 holds such a path to the approved budget of both tickets; the approval itself is the core's check.
- Suggestion: normalize each path once in `taskTickets` (`board-jobs.ts:7`), so the core's checks, the board's move and every plugin read the ticket it leads to; then `paths` in `packages/orchestration/src/plans.ts` can go.
- Status: deferred (client summary)

## F2. a committed symlink escapes the approved budget

- Kind: fix
- Found by: 2027-01-02-review-a216b7db (review), 2027-01-02
- Where: `packages/orchestration/src/plans.ts:88`
- What: Adds to F1: the worker only inferred this, and I confirmed it. With SH0001 approved at $3, `Ticket: spec/features/SH0002-logo/link.md`, a committed symlink to `../SH0001-cart/ticket.md`, started a worker at $4. Normalizing the path in `taskTickets`, as F1 suggests, would not catch it.
- Status: deferred (client summary)
