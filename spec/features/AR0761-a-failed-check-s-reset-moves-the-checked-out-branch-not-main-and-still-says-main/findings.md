# AR0761 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The dead-merge recovery still moves whatever branch HEAD points to

- Kind: fix
- Found by: 2026-12-08-worker-69713ad6 (worker), 2026-12-08
- Where: `packages/delivery/src/merge-recovery.ts:34-37`
- What: `recoverMerge` runs `git update-ref HEAD <parent> <hash>`, `git read-tree -m -u <hash> <parent>` and, when that refuses, `git update-ref HEAD <hash> <parent>`, so a checkout switched to another branch whose tip is the merge commit (`git checkout -b wip` after the merge) has `wip` moved back and main keeps the merge, as F1 of AR0745 reproduced for the reset. AR0761 fixed the reset after a failed check (`merge-reset.ts`) and put `merge-recovery.ts` Out, since it does not know main's name. [INFERENCE: read from the lines, not run.]
- Suggestion: record main's branch name with the merge the recovery reads, then move `refs/heads/<main>` and the files only while HEAD is main, as `merge-reset.ts` now does; or settle it with F2 of AR0745 by calling `resetMerge`. Out: any change of what the recovery says when HEAD is main.
- Status: deferred (client summary)
