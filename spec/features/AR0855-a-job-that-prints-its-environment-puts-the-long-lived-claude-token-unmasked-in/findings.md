# AR0855 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. omp's own transcript in the job record is not masked

- Kind: fix
- Found by: 2026-12-23-review-aff14f32 (review), 2026-12-23
- Where: `packages/core/src/wrapper.ts:84`
- What: A job that prints its environment probably leaves the raw token in `<record>/session/` until the record is pruned. `docs/deploy.md:37` and `config.md:26` say "a job's record" without this exception. This is inferred from `--session-dir <record>/session` and not observed with a real omp; the worker's final message says the same, but no finding records it.
- Status: deferred (client summary)
