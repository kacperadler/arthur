# AR0787 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A read-only kind's dirty checkout on another machine is still kept

- Kind: fix
- Found by: 2026-12-14-worker-0d414b04 (worker), 2026-12-14
- Where: `packages/core/src/remote-job.ts:92`
- What: this ticket's fix covers a job here only (`job-records.ts`). A job on another machine goes through `arthur remote-job prune`, whose `git worktree remove` runs without `--force` for every kind, so a stopped review's checkout there with a leftover mutation is kept the same way the local one was. Seen in the code; not reproduced on a machine. The ticket's Scope In names only `job-records.ts`, its prune test and `prune.md`, so the remote path stayed out.
- Suggestion: pass `--force` in `remote-job.ts`'s prune when the record's `branch` there is empty, with a test on the fake machine as in `machine-control.test.ts`; update `remote-job.md:13` ("Git refusing one with changes").
- Budget: 2
- Status: open
