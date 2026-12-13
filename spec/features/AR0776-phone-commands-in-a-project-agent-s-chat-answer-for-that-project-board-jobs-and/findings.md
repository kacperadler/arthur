# AR0776 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. /stopall in a project agent's chat still stops every project's jobs

- Kind: ux
- Found by: 2026-12-13-worker-bb62ef47 (worker), 2026-12-13
- Where: `packages/core/src/job-commands.ts:59`
- What: `/stopall` takes no project in the shell (`arthur stopall`), so AR0776's Done means leave it out, and it stays "stop every running job of every project" wherever it is sent. Sent in a project agent's chat, where `/board` and `/jobs` now answer for that project alone, it stops the jobs of every other project too, the coordinator's included. Reproduce: two projects with running jobs, one with an agent in a chat; send `/stopall` there; both projects' jobs end `stopped`.
- Suggestion: the owner decides whether `/stopall` in a project agent's chat stops that project's jobs alone (`from.project`, as `/jobs` reads it, with `stopAll` filtering `running()` by the record's `project`), or keeps stopping every job with a reply that says so. The shell form stays as it is.
- Status: deferred (client summary)
