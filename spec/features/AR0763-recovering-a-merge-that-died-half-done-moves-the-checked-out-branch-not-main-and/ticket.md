# AR0763 - Recovering a merge that died half done moves the checked-out branch, not main, and merges again into that branch

```json
{
  "id": "AR0763",
  "title": "Recovering a merge that died half done moves the checked-out branch, not main, and merges again into that branch",
  "date": "2026-12-11",
  "budget": 4
}
```

## Description

When `arthur run` starts after a merge died half done (a crash or reboot during its checks), the recovery moves back whatever branch the project's checkout has open, not main, and then reruns the merge into that branch. This ticket makes the recovery move main only, as AR0761 made the reset after a failed check do, and leave everything as it is when the checkout is no longer on main.

## Goal

After a crash or reboot during a merge, a branch the owner switched to loses its commit. Main keeps an unchecked merge while Arthur says it went back, and the automatic rerun merges into the wrong branch.

Evidence:
- `packages/delivery/src/merge-recovery.ts:27`: it reads the supposed merge commit from `HEAD` (`rev-list --parents -n 1 HEAD`), not from main.
- `packages/delivery/src/merge-recovery.ts:34,37`: it moves the branch back with `git update-ref HEAD <parent> <hash>`, and undoes with `update-ref HEAD <hash> <parent>`, whatever branch HEAD points to.
- `packages/delivery/src/merge-recovery.ts:41`: it then reports "main went back from its merge commit ... to ...".
- Reproduced in a temporary repository: a `--no-ff` merge on `main`, then `git checkout -b experiment`, then the same `update-ref HEAD <parent> <hash>`. The result was `main 8c8b199 experiment b8f2ffb merge 8c8b199 parent b8f2ffb`: `experiment` went back, and main kept the merge whose checks never passed.
- `packages/delivery/src/merge-command.ts:70-71`: the `merging` file holds only the job id. Main's name is read later, at `:93`, from HEAD's own branch, and is never recorded. So the recovery cannot know main.
- `packages/delivery/src/pass-forward.ts:80-84,99`: the recovery runs for every project when `arthur run` starts, which can be hours after the crash. It then forwards `arthur merge --auto <job>`, which at `merge-command.ts:93` takes HEAD's branch as main. So the rerun merges into `experiment`.
- `packages/delivery/src/merge-reset.ts:13,19`: AR0761 already moves `refs/heads/<main>` with a compare-and-swap, and moves the files only while HEAD is main. The recovery repeats the older form of that same move (F2 of AR0745).
- `packages/delivery/docs/commands/merge.md:57`: the doc says main moves back.

- Kind: fix

## Done means

- A merge records main's branch name when it starts; `merging()` and the "in progress" refusal still read the job id alone.
- The recovery of a dead merge moves `refs/heads/<main>` back from the merge commit through `merge-reset.ts`'s move, and moves the files only while HEAD is main; its own messages stay as they are when HEAD is main.
- A `merging` file with no recorded main, or a checkout that is no longer on main, leaves every branch and file as it is, reruns no merge, and tells the coordinator, naming both branches.
- A new case in `packages/delivery/test/pass-forward.test.ts` switches to a new branch at the merge commit before the recovery runs, and asserts main and the new branch both keep their commits and no merge reruns; it fails on main today and passes after the change.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/delivery/src/merge-command.ts`: record main's branch name beside the job id in `merging`, or in a file next to it.
- `packages/delivery/src/merge-recovery.ts`: move `refs/heads/<main>` through `merge-reset.ts`'s move; leave everything when main is unknown or not checked out.
- `packages/delivery/test/pass-forward.test.ts`: the case above.

Out:
- What the recovery says when HEAD is main.
- `arthur merge` on a checkout that is not on main from its start.

## Decisions

- 2026-12-11: Source: audit spec/quality/2026-12-11.md
- 2026-12-11: Source: F1 of AR0761
- 2026-12-11: Source: F2 of AR0745
- 2026-12-11: Ticket approved by the owner: AR0763, a merge recovery moves only main back; the owner: "AR-D762 yes, AR-D763 yes" (AR-D762)
- 2026-12-12: Merge AR0763 into main; the owner: "AR-D770 yes" (AR-D770)
