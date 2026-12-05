# AR0760 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A projects folder made after a job's run started stays hidden to that run

- Kind: fix
- Found by: 2026-12-05-worker-33811750 (worker), 2026-12-05
- Where: `packages/core/src/job-sandbox.ts:116`, `:49-52` of its script
- What: the sandbox shows `<home>/projects` by opening it when the run starts; a shown path that is not there then is skipped. A home where the projects plugin first loads while jobs run (the plugin newly added to `arthur.config.ts`) gets the folder after those runs started, so they cannot read its lists until continued: `test/other-projects.ts:37-38` sees `prefixes` with `existsSync` (Landlock does not refuse a stat) and its `readFileSync` throws EACCES, refusing every commit; the worktree guard falls back to the record's list. [INFERENCE] from the script's `except OSError: continue` on a missing shown path; not run.
- Suggestion: have the projects plugin make `<home>/projects` at its setup even with no list to keep, or have the spawn make it before the wrapper starts; the core writing a plugin's folder stays out.
- Status: deferred (client summary)
