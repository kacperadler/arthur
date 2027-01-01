# AR0927 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The session of a removed agent can still schedule a worker on no ticket

- Kind: security
- Found by: 2027-01-01-worker-a01e4d55 (worker), 2027-01-01
- Where: `packages/orchestration/src/actor.ts:11`, `packages/schedule/src/schedule-command.ts:117`
- What: an agent no project file names any more runs on until `arthur run` starts again. `sessionOf` does not find its folder, so `actor` answers nothing and `arthur schedule add` takes it for a terminal. Run through the CLI with `ARTHUR_ORCHESTRATION_FOLDER` set to `<home>/orchestration/agents/gone`: `arthur schedule add gone 09:00 --task 'Fix the cart.'` added the entry. `arthur spawn` refuses there, since orchestration's own check reads the variable too (`spawn-rules.ts:81`). This ticket names `actor` as the source, and a change of what `actor` answers is outside its Scope.
- Suggestion: orchestration's `actor` names such a session, so each plugin that asks who acts holds it to an agent's rules, and the event log stops stamping it as the terminal's user. Schedule needs no change then, but the words in brackets on it in `packages/schedule/docs/commands/schedule.md` go.
- Status: deferred (client summary)

## F2. A project agent can schedule a job of another project

- Kind: security
- Found by: 2027-01-01-worker-a01e4d55 (worker), 2027-01-01
- Where: `packages/schedule/src/schedule-command.ts:104`
- What: orchestration refuses a spawn for another project from a project agent's session (`spawn-rules.ts:73`), but `arthur schedule add` does not compare the projects. Run through the CLI in the session of `shop`'s agent: `arthur schedule add other 09:00 --task 'Ticket: spec/features/SH0001-cart/ticket.md' --project blog` added a job for `blog`. By the code, `arthur run` then spawns it in no agent's session, where that refusal does not hold; that start was not run. For a worker, its ticket must still be approved.
- Suggestion: `add` refuses a job for a project other than the one `actor.project` answers, in the words of orchestration's refusal. A message to another project's agent stays out: agents may tell each other.
- Status: deferred (client summary)
