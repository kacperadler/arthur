# AR0756 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. Inside a job `arthur schedule` says none of the file's entries run, when the job only cannot read the file

- Kind: ux
- Found by: 2026-12-30-worker-3aaf5217 (worker), 2026-12-30
- Where: `packages/schedule/src/entry-file.ts:26`
- What: with `file: ".arthur/schedule.json"` a job's sandbox hides the file with the rest of Arthur's home. `arthur schedule` run inside a job from the owner's checkout printed `.arthur/schedule.json: none of its entries run: EACCES: permission denied, open '…'`. The entries do run in `arthur run`, which reads the file; a job could report the schedule as broken. The doc page now says what the line means; the text itself is unchanged, since this ticket's Scope leaves out how the plugin reads the file.
- Suggestion: inside a job, print that the file is kept in Arthur's home, which a job cannot read, as `arthur stats` does (`HIDDEN` in `packages/stats/src/stats-command.ts`). The sweep's own notice for a file it cannot read stays as it is.
- Status: deferred (client summary)
