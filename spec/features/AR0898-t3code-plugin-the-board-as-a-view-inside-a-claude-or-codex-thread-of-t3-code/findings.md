# AR0898 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The board's last line names /board all, which a T3 Code thread does not have

- Kind: ux
- Found by: 2026-12-31-worker-ca2c1dc8 (worker), 2026-12-31
- Where: `packages/core/src/board-text.ts:27`
- What: with merged or dropped tickets left out, the `board` tool's answer, and so the view, ends with `+ 1 dropped: the full board is /board all`. That is a channel's command; in a T3 Code thread the way to the full board is the tool's `all: true`. Seen by calling `board` through `arthur mcp` on a board with a dropped ticket.
- Suggestion: the `board` tool replaces the end of that line with `ask for all: true`. Out: the line as channels and the coordinator get it.
- Status: deferred (client summary)
