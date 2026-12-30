# AR0888 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. In a project agent's session arthur schedule lists nothing: its own project counts as --project

- Kind: fix
- Found by: 2026-12-29-worker-e13bbebd (worker), 2026-12-29
- Where: `packages/schedule/src/schedule-command.ts:36`
- What: `list` and `remove` refuse any project (`--project is for add only`, exit 2), and the CLI passes the project of the agent a command runs for (`packages/core/src/cli.ts:25` and `:42`). Run in a temporary folder with this branch: `ARTHUR_PROJECT=shop arthur schedule list` printed that refusal and exit 2, while `arthur schedule list` without the variable printed the entries. So an agent cannot see or remove the entries that wake it. It was so before this ticket.
- Suggestion: decide what a project means for the two verbs: ignored, or for `list` only the entries that name it. Then change the check, its test in `packages/schedule/test/registered.test.ts` and the "Wrong usage" line of the doc page. Which sessions may add or remove stays out.
- Status: deferred (client summary)

## F2. The vision says a schedule action is a message to the coordinator only

- Kind: docs
- Found by: 2026-12-29-worker-e13bbebd (worker), 2026-12-29
- Where: `spec/vision.md:71`
- What: the row of the schedule plugin says an entry "does an action (a message to the coordinator, optionally a named procedure)". Since this ticket the message may go to a project's agent or a role agent of it. The vision is the owner's, so this branch leaves it.
- Suggestion: "(a message to the coordinator, a project's agent or a role agent of it, optionally with a named procedure)".
- Status: deferred (client summary)

## F3. The coordinator's role does not say that a schedule entry can name a project's agent

- Kind: docs
- Found by: 2026-12-29-worker-e13bbebd (worker), 2026-12-29
- Where: `packages/orchestration/roles/coordinator.md:43`
- What: the line says that what the owner asks for at a set time goes in with `arthur schedule add`, and nothing about whose work it is. A coordinator that does not open the command's page can still add an entry for itself and pass the work on by hand. The roles are not in this ticket's Scope.
- Suggestion: add to the line: work of a project's agent with `--project <name>`, a role agent's with `--agent <name>` too, so that session is woken directly.
- Status: deferred (client summary)
