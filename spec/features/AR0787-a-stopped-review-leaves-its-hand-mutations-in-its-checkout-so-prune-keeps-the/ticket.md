# AR0787 - A stopped review leaves its hand mutations in its checkout, so prune keeps the worktree

```json
{
  "id": "AR0787",
  "title": "A stopped review leaves its hand mutations in its checkout, so prune keeps the worktree",
  "date": "2026-12-14"
}
```

## Description

A reviewer mutates the branch's code by hand (`sed -i`) to see whether a test catches it, then puts it back. A review stopped mid-mutation (its budget reached) leaves the change in its checkout. A review is a read-only kind with no branch, so nothing in that checkout is work to keep, yet `arthur prune` keeps the worktree, branch and record because `git worktree remove` refuses a changed tree. The worktree then stays on disk until someone removes it by hand. After this ticket a read-only kind's worktree is removed with its changes.

## Goal

Evidence (2026-12-14):
- A review ended `limit: budget: its cost $2.0338 reached its budget of $2`; `git status --short` in its checkout shows ` M server/src/modules/operator/operator.service.ts`, the reviewer's unrestored mutation.
- `arthur prune` of it printed `kept its worktree, branch and record`, from `packages/core/src/job-records.ts:168-169`: `git worktree remove` without `--force` for every kind (`packages/core/docs/commands/prune.md:9`).

- Kind: fix

## Done means

- `arthur prune` of an ended read-only-kind job (empty `branch`) whose checkout has changed or untracked files removes the worktree and frees the record. A test in the core's prune tests that fails on main.
- A worker job (a branch) with uncommitted changes is still kept, as today. A test.
- The planted Git config check still runs before any removal, for both.
- `prune.md` says a read-only kind's changes are removed with its worktree.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/core/src/job-records.ts`
- its prune test in `packages/core/test/`
- `packages/core/docs/commands/prune.md`

Out:
- Making a reviewer restore its own mutations: the role already says so; a stopped run cannot.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0787, prune removes a stopped review checkout with leftover mutations, budget $9.69; the owner: "AR-D807 1, AR-D808 1, AR-D805 1, AR-D806 1, AR-D809 1, AR-D810 1, AR-D811 1, AR-D812 1" (AR-D810)
