# AR0787 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A read-only kind's dirty checkout on another machine is still kept

- Kind: fix
- Found by: 2026-12-14-worker-0d414b04 (worker), 2026-12-14
- Where: `packages/core/src/remote-job.ts:92`
- What: this ticket's fix covers a job here only (`job-records.ts`). A job on another machine goes through `arthur remote-job prune`, whose `git worktree remove` runs without `--force` for every kind, so a stopped review's checkout there with a leftover mutation is kept the same way the local one was. Seen in the code; not reproduced on a machine. The ticket's Scope In names only `job-records.ts`, its prune test and `prune.md`, so the remote path stayed out.
- Suggestion: force in `remote-job.ts`'s prune only as `job-records.ts` now does: the record's `branch` there empty and `git worktree list --porcelain` showing the checkout detached, Git's own answer, never the record's (review 2026-12-14-review-67c60542, finding 1); a test on the fake machine as in `machine-control.test.ts`; update `remote-job.md:13` ("Git refusing one with changes").
- Budget: 2
- Status: deferred (client summary)

## F2. job-records.ts is yellow (203 lines) with an obvious split

- Kind: refactor
- Found by: 2026-12-14-worker-0d414b04 (worker), 2026-12-14
- Where: `packages/core/src/job-records.ts`
- What: this branch's Git-side detached check (five counted lines) moved the file from 198 to 203 counted lines, into yellow; `test/structure.test.ts` prints it each run.
- Suggestion: move `prune` and its header comment (about 50 lines, called only by `jobUpkeep`) into a file of its own, such as `job-prune.ts`; `findJob`, the records and the jobs text stay.
- Budget: 1
- Status: deferred (client summary)

## F3. Two edits together still force the removal

- Kind: fix
- Found by: 2026-12-14-review-f54dbb63 (review), 2026-12-15
- Where: `packages/core/src/job-records.ts:171`
- What: If someone both empties a worker record's `branch` and detaches its worktree by hand, the uncommitted work is deleted. Each edit alone is caught; only the pair gets through, and it needs a write into `<home>/jobs/<id>`.
- Status: deferred (client summary)
