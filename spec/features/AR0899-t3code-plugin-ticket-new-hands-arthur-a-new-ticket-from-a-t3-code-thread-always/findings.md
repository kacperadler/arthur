# AR0899 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A comment in a handed-over text is hidden from an owner who reads the ticket rendered

- Kind: security
- Found by: 2027-01-01-worker-3930cb9f (worker), 2027-01-01
- Where: `packages/t3code/src/hand-over.ts:50`
- What: `ticket_new` takes a text that holds `<!--`. Markdown renders nothing of a comment, and one never closed hides the rest of the ticket, its Source line too, while a worker reads the file as it is. So an owner who reads `ticket.md` rendered could approve words he did not see. The rules that hold the ticket in planning are not touched: autopilot reads the Decisions from the raw text. Found by reading `check` in that file and `preApprove` in `packages/orchestration/src/autopilot.ts`; [INFERENCE] on how a given viewer renders it, none was tried.
- Suggestion: `check` refuses `<!--` in any text, with a test row. Out: comments in tickets that Arthur's own agents write.
- Status: deferred (client summary)

## F2. A goal can still hold a wording of Effort that refuses the ticket's worker

- Kind: fix
- Found by: 2027-01-01-worker-2b4250ed (worker), 2027-01-01
- Where: `packages/t3code/src/hand-over.ts:59`
- What: `ticket_new` refuses a list item of `goal` that starts with `Effort:`, by the pattern it has for `Kind:` and `Plan:`. Orchestration's `EFFORT` (`packages/orchestration/src/plans.ts:21`) is wider. Run over both patterns, `- _Effort_: high`, `- [ ] Effort: high`, `- Effort level: high`, `- Effort is high`, `- Effort high`, `• Effort: high`, `— Effort: high` and `Effort: high` pass `ticket_new` and match `EFFORT`. Such a ticket waits in planning as any other, and its worker is refused at the spawn with the line named, so nothing runs at a lower level; someone has to fix the line by hand.
- Suggestion: give `check` orchestration's pattern for Effort, with these as test rows. Out: `Kind:` and `Plan:`, whose pattern is the same as orchestration's `MARK`.
- Status: deferred (client summary)
