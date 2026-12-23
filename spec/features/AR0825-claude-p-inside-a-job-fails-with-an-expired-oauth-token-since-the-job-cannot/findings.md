# AR0825 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The long-lived Claude token is not named out of logs and messages

- Kind: security
- Found by: 2026-12-23-worker-6fe09877 (worker), 2026-12-23
- Where: `packages/core/src/host.ts:60`, `packages/core/src/wrapper.ts:66`
- What: `CLAUDE_CODE_OAUTH_TOKEN`, set in the service's environment as docs/setup.md, step 9, says, is inherited by every job. The values Arthur replaces by their names are those of `core.envFile` and of plugins' `...Env` variables (and, in a job, of the files it hides), by those lines, so a job that prints its environment puts the token as it is in its record's log, and a final message that quotes it goes on to the channels. Read from the code, not run.
- Suggestion: name the value of `CLAUDE_CODE_OAUTH_TOKEN` as an env file's value is named, with a test on the job's log and the event log; the sandbox stays as it is.
- Status: deferred (client summary)
