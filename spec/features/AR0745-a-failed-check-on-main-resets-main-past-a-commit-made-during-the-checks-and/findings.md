# AR0745 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A branch checked out at the merge commit while the checks run is moved in main's place

- Kind: fix
- Found by: 2026-12-06-worker-547e1b5f (worker), 2026-12-06
- Where: `packages/delivery/src/merge-reset.ts:15`, `packages/delivery/src/merge-recovery.ts:34`
- What: the compare-and-swap is `git update-ref HEAD <before> <merge>`, and Git moves the branch HEAD names at that moment. Reproduced in a scratch repository: `before`, a `--no-ff` merge on `main`, `git checkout -b wip`, then `git update-ref HEAD <before> <merge>` and `git read-tree -m -u <merge> <before>`: both exit 0, `wip` is at `before` with its files, and `main` still holds the merge. `arthur merge` would then say `main reset to <before>` while main keeps the failed merge. No commit is lost (`wip` held none of its own), and the reset before AR0745, `git reset --keep`, moved the checked-out branch the same way. A branch checked out at any other commit makes the swap fail, so nothing moves.
- Suggestion: before the swap, compare `git symbolic-ref --short HEAD` with the branch the merge was made on, and leave everything as it is, naming both branches, when they differ; the same in `recoverMerge`. Out: what `arthur merge` does when the checkout is on another branch from its start.
- Status: deferred (client summary)

## F2. The reset after a failed check and the recovery of a dead merge hold the same move twice

- Kind: refactor
- Found by: 2026-12-06-worker-547e1b5f (worker), 2026-12-06
- Where: `packages/delivery/src/merge-reset.ts:15-28`, `packages/delivery/src/merge-recovery.ts:34-41`
- What: both run `git update-ref HEAD <parent> <merge>`, `git read-tree -m -u <merge> <parent>` and, when that refuses, `git update-ref HEAD <merge> <parent>`. AR0745's Scope left `merge-recovery.ts` out, so the new file repeats it, and delivery's line budget went from 2477 to 2506.
- Suggestion: `recoverMerge` calls the move of `merge-reset.ts` and keeps its own messages; the budget goes down by what the call saves. Out: any change of what either says.
- Status: deferred (client summary)

## F3. a branch other than main, checked out at a different commit during the checks, is reported as main having moved; this adds to F1

- Kind: fix
- Found by: 2026-12-06-review-b7d67fe5 (review), 2026-12-06
- Where: `packages/delivery/src/merge-reset.ts:16-20`
- What: The swap fails and `top` is that branch's commit. The refusal then says "main … moved … to <top>" while main still holds the merge, and its rebase command would rewrite the checked-out branch, not main. A detached HEAD at the merge commit is another case of F1 itself: the swap moves the detached HEAD and the output says `main reset`.
- Status: deferred (client summary)
