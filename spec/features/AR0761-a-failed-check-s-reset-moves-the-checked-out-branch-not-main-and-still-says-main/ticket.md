# AR0761 - A failed check's reset moves the checked-out branch, not main, and still says main was reset

```json
{
  "id": "AR0761",
  "title": "A failed check's reset moves the checked-out branch, not main, and still says main was reset",
  "date": "2026-12-08",
  "budget": 5
}
```

## Description

When a merge's checks fail on main, Arthur resets the merge. If the main checkout was switched to another branch while the checks ran, the reset moves that other branch back instead of main. Main keeps the merge whose check failed, and Arthur still prints that main was reset. With this fix the reset always moves main itself, and a refusal names main's own commit.

## Goal

A failed check must leave main as it was before the merge, and the line the coordinator acts on must say what really happened. Today the reset moves whatever branch HEAD points to when the checks end.

Evidence (audit 2026-12-08, proposal 1):

- `packages/delivery/src/merge-reset.ts:15`: the reset runs `git update-ref HEAD <before> <made>`, which moves the branch HEAD points to when the checks end. The merge knows main's name from `merge-command.ts:93` but never passes it.
- `packages/delivery/src/merge-reset.ts:16-20`: when the compare fails, the refusal reads `HEAD`, the checked-out branch, reports it as "main moved", and names a `rebase` command that would run on that other branch.
- `packages/delivery/src/merge-command.ts:159-160`: an empty answer from `resetMerge` prints `check failed on main (...); main reset to <before>, branch kept`, then reinstalls main's dependencies.
- In a temporary repository: a merge commit on `main`, then `git checkout -b experiment`, then `resetMerge(root, git, made, before)` returned `""`, and left `main 00289c7 experiment c49848d made 00289c7 before c49848d`: `experiment` went back to the pre-merge commit, and `main` kept the failed merge.
- `packages/delivery/test/merge-checks.test.ts:430-461` covers a commit on main, a local change and a locked ref; none switches the branch during the checks.

- Kind: fix

## Done means

- `resetMerge` moves `refs/heads/<main>` from the merge commit to the commit before it, whatever HEAD points to, and updates the files (`read-tree -m -u`) only while HEAD still points at main.
- When main itself moved during the checks, the refusal names main's own commit, not HEAD's, and its `rebase` advice is about main.
- A new test in `packages/delivery/test/merge-checks.test.ts`, using its `failing` helper, runs `git checkout -b` while the checks run and asserts main is back at the pre-merge commit and the other branch is untouched. It fails on main today and passes after the change.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/delivery/src/merge-reset.ts`: take main's name; move `refs/heads/<main>`; files only while HEAD is main; refusal names main's commit.
- `packages/delivery/src/merge-command.ts`: pass main's name (from line 93) to `resetMerge`.
- `packages/delivery/test/merge-checks.test.ts`: the test above.

Out:
- `merge-recovery.ts`, which does not know main's name.
- Merging the reset and the dead-merge recovery into one move (F2 of AR0745).

## Decisions

- 2026-12-08: Source: audit spec/quality/2026-12-08.md
- 2026-12-08: Source: F1 of AR0745
- 2026-12-08: Source: F3 of AR0745
- 2026-12-08: Ticket approved by the owner: AR0761, a failed merge check resets main itself and says so truly; the owner: "AR-D760 yes" (AR-D760)
- 2026-12-08: Merge AR0761; the owner: "AR-D761 yes" (AR-D761)
