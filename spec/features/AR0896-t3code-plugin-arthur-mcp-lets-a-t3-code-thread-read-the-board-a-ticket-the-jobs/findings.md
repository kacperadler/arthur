# AR0896 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. arthur plugin new in a T3 Code thread fails on a missing file instead of saying why

- Kind: ux
- Found by: 2026-12-30-worker-4266e2e2 (worker), 2026-12-31
- Where: `packages/develop/src/plugin-new.ts:51`
- What: in a process started from T3 Code a command a job may run answers as inside a job named `t3code-thread` (`packages/t3code/docs/t3code.md`). `arthur plugin new mine --budget 100` then reads that job's record, which does not exist, and prints `arthur plugin: ENOENT: no such file or directory, open '<home>/jobs/t3code-thread/worktree'`, exit 1. It writes nothing, so only the message is wrong. The same happens in any job run bare whose record is gone.
- Suggestion: `plugin new` refuses with one line when the job it is told it runs in has no record in the home. Letting a T3 Code thread make a package in its own worktree stays out.
- Status: open
