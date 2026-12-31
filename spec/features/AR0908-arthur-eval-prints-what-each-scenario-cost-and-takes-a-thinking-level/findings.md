# AR0908 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The paid check on a real scenario is still open

- Kind: fix
- Found by: 2026-12-31-review-aece0131 (review), 2026-12-31
- Where: `packages/develop/docs/commands/eval.md:22`
- What: The worker compared the cost on two real omp streams through a fake `omp`, not in a live `arthur eval`, and says so. I could not repeat that: the saved transcripts under the main checkout's `.arthur/develop/evals` are unreadable from this job (EACCES). The coordinator should run the worker's two listed commands once this is live.
- Status: deferred (client summary)
