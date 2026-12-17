# AR0793 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. spec/features/_template/ticket.md still lists the kinds without content

- Kind: docs
- Found by: 2026-12-14-worker-1fdc9e0b (worker), 2026-12-14
- Where: `spec/features/_template/ticket.md:19`
- What: the template's Kind line ends at `ux`; the branch adds the kind `content` everywhere else. A worker cannot change it: the write guard and orchestration's paper-check (`packages/orchestration/src/paper-check.ts:8`) refuse any branch that changes a `spec/features/*/ticket.md`, `_template` included. `test/ticket-kinds.test.ts` now pins the other templates exactly and this one as a prefix of the list, so the suite is green before and after the coordinator's sync.
- Suggestion: after the merge, the coordinator commits on main the one line `- Kind: feat | fix | security | perf | refactor | test | docs | build | ci | chore | ux | content` at `spec/features/_template/ticket.md:19`. Nothing else.
- Status: deferred (client summary)
