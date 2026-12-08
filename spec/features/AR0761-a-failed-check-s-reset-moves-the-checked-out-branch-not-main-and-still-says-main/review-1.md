# AR0761 - Review 1

- Job: 2026-12-08-review-9646a82e
- Branch: arthur/2026-12-08-worker-69713ad6
- Commit reviewed: 57c5a2cb8be8b7eba574cfcd6424bde6c0e80abe
- Verdict: PASS

## Final message

PASS

AR0761 is ready to merge. Every "Done means" point is met, both additions beyond the ticket are in scope, and all three hand mutations are caught by the tests.

## Findings
No blocking findings.

- **What the ticket asked for:**
  - `packages/delivery/src/merge-reset.ts:13` moves `refs/heads/<main>` from the merge commit back to the commit before it, with the merge commit as the expected old value, whatever HEAD points to.
  - `merge-reset.ts:21` moves the files (`read-tree -m -u`) and `ORIG_HEAD` only while `symbolic-ref HEAD` is still `refs/heads/<main>`.
  - When main moved during the checks, the refusal at `merge-reset.ts:15-18` reads main's own commit, and the rebase it suggests names `<main>`. The new test at `merge-checks.test.ts:473` runs that rebase and shows it moves main and leaves `experiment` alone.
  - `packages/delivery/src/merge-command.ts:159` passes `main`, which line 93 read from `symbolic-ref` (detached HEAD is refused at line 94, so `main` is never empty).
  - The test the ticket asked for is at `merge-checks.test.ts:463`. It uses `failing`, covers both `checkout -b` and `--detach`, and checks that main is back, the checkout is unchanged and nothing is reinstalled.
- **First addition, in scope (no dependency reinstall when HEAD is off main):** the old path would have printed "reinstall of main's dependencies" while installing into another branch's checkout. That breaks the ticket's Goal ("the line the coordinator acts on must say what really happened") and goes against its "files only while HEAD is main". The line still starts with `; main reset to`, so the coordinator's rule at `merge.md:85` still matches it, and "main is as it was" holds for main's own branch. `merge.md:76` documents it.
- **Second addition, in scope (Git's refusal when main was deleted):** without `top === ""` at `merge-reset.ts:17`, a deleted main would have printed "it moved from <made> to " with an empty commit, a false line of the kind the ticket fixes. The test at `merge-checks.test.ts:491` covers it and `merge.md:78` lists it.
- **Docs:** `merge.md:76,78` now describe the reset of main's own branch, the line for a checkout no longer on main, the rebase that names `<main>`, and a deleted main. There is no leftover `update-ref HEAD` in the range; the one in `merge-recovery.ts` is excluded by the ticket's Out and is the branch's F1.

## Notes
- (minor) `packages/delivery/src/merge-reset.ts:21`: there is a short gap between the ref swap (line 13) and the HEAD check (line 21). A checkout made inside that gap would get its files moved, or be judged wrongly. The window is milliseconds and no test can hit it reliably.
- (minor) `packages/delivery/src/merge-reset.ts:25`: the worker's mutate survivor (the undo moves `HEAD` instead of `ref`) is an equivalent mutant, since line 21 has just found HEAD to be main. It needs no test.

## Checks run (on `57c5a2cb`)
- **Merge reset tests:** the 6 reset tests in `merge-checks.test.ts` plus the 2 reset tests in `merge-steps.test.ts`, filtered by `--test-name-pattern`. All 8 pass, 0 fail.

| Mutation in `merge-reset.ts` | Result | Failing tests |
|---|---|---|
| 1. Swap `HEAD` instead of `refs/heads/<main>` (line 13) | 5 pass, 3 fail | switched branch or detached HEAD (463); main deleted (491); main's branch locked (456) |
| 2. Move files when HEAD is on another branch (line 21 check never true) | 7 pass, 1 fail | switched branch or detached HEAD (463) |
| 3. Drop the expected old value (`update-ref ref before`) | 5 pass, 3 fail | commit made on main during the checks (429); main moved while the checkout switched (473); main deleted (491) |

Each mutation was undone with `git checkout -- packages/delivery/src/merge-reset.ts`, and `git status --short` is clean.

As you asked, I did not run `npm run mutate`, `npm run check` or the full `npm test`. The worker's results for those (tsc clean; 1931 pass, 0 fail) were not reproduced here.

PASS