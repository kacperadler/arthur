# AR0857 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The docs do not say the coordinator's own transcripts keep a printed token, and no prune removes them

- Kind: docs
- Found by: 2026-12-25-worker-6afbb6ad (worker), 2026-12-25
- Where: `docs/deploy.md:37`, `packages/orchestration/docs/commands/coordinator.md:12` and `:119`
- What: the token reaches the coordinator too (`docs/deploy.md:37`). Its agent is an omp that keeps its conversations on disk, the coordinator's under omp's default session folder (step 4 gives no `--session-dir`), a project agent's in `<home>/orchestration/agents/<project>/sessions/`. A real `omp -p` (18.18.7) kept a printed made-up token raw in its session file; that the interactive coordinator does the same is inferred, not run. These files are in no job record, so `arthur prune` and the merge do not remove them.
- Suggestion: one sentence in `docs/deploy.md` beside the job transcript's, naming both folders, after checking a coordinator session with a made-up value; masking omp's files stays out.
- Budget: 1.5
- Status: deferred (client summary)
