# AR0796 - Prune keeps a read-only job checkout with changes on another machine

```json
{
  "id": "AR0796",
  "title": "Prune keeps a read-only job checkout with changes on another machine",
  "date": "2026-12-15",
  "budget": 5
}
```

## Description

AR0787 made `arthur prune` remove a stopped review's checkout with its leftover changes on this machine. On another machine, prune still runs `git worktree remove` without `--force` for every kind, so a stopped review's checkout there is kept for good, and every prune prints the same refusal. After this ticket a read-only kind's checkout on another machine is removed with its changes, decided as here by Git's own answer, never the record's alone.

## Goal

A stopped review on another machine keeps its checkout and its leftover hand mutation for good: the disk leak and noisy prune line AR0787 fixed here, while `prune.md` says it is fixed everywhere.

Evidence (audit `spec/quality/2026-12-15.md`, proposal 3):
- `packages/core/src/job-records.ts:168-171`: here, `--force` only when the record's `branch` is empty and `git worktree list --porcelain` shows the checkout detached.
- `packages/core/src/remote-job.ts:92`: on another machine, `git worktree remove` without `--force` always; `remote-job.ts:171-173` throws on Git's refusal, so everything is kept.
- `packages/core/test/machine-control.test.ts:219-221`: only a worker's dirty worktree there is tested.
- `packages/core/docs/commands/prune.md:9` and `remote-job.md:13` disagree with each other.

- Kind: fix

## Done means

- `arthur remote-job prune` removes a checkout with `--force` only when the record's `branch` there is empty and `git worktree list --porcelain` in the repository there shows it detached. A test in `machine-control.test.ts` next to the worker case: a read-only kind's dirty checkout is removed and its record freed; it fails on main.
- A worker's dirty worktree there is still kept, and one whose record was edited to an empty branch while Git shows a branch checked out is kept. Tests.
- `remote-job.md` and `prune.md` say the same as the code.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/core/src/remote-job.ts`
- `packages/core/test/machine-control.test.ts`
- `packages/core/docs/commands/remote-job.md` (and `prune.md` if it still disagrees)

Out:
- Two hand edits together forcing the removal (AR0787 F3).
- Splitting the yellow `job-records.ts` (AR0787 F2).

## Decisions

- 2026-12-15: Source: audit spec/quality/2026-12-15.md
- 2026-12-15: Source: F1 of AR0787
- 2026-12-16: Ticket approved by the owner: AR0796, prune on another machine removes a review checkout with leftover changes, budget $9.69; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D829)
- 2026-12-16: Merge AR0796; the owner: "AR-D847 1, AR-D845 1, AR-D841 1, AR-D840 1, AR-D839 1, AR-D842 1" (AR-D845)
- 2026-12-16: Core line budget raised by 3 lines (7697 -> 7700) for the check on another machine; recorded by the coordinator from the worker's report.
