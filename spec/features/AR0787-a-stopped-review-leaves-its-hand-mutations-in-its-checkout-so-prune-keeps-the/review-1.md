# AR0787 - Review 1

- Job: 2026-12-14-review-67c60542
- Branch: arthur/2026-12-14-worker-0d414b04
- Commit reviewed: f19273dc2bc9009b014029957cd5e0d363a31b6d
- Verdict: FAIL

## Final message

**Verdict: FAIL.** Prune can delete a worker's uncommitted work. The branch decides whether to use `--force` from the record's `branch` file alone, and that file can be emptied or deleted while the worktree is still on the worker's branch.

## Findings

1. **`packages/core/src/job-records.ts:168`: a worker's uncommitted work is deleted when its record's `branch` is empty or missing.**
   - The new line is `git("worktree", "remove", ...(branch === "" ? ["--force"] : []), worktree)`. Whether to force comes only from the record's `branch` file. `field` reads a missing file as `""`, and `unpruned` (`job-sandbox.ts:91`) lets an empty branch through. Nothing asks Git whether the worktree really is a read-only checkout.
   - I ran a throwaway test (since removed; `git status --short` is clean). I made two ended workers, each with an uncommitted `notes.txt` and a worktree on `arthur/<id>`. In one record I wrote `""` to `branch`; in the other I deleted the `branch` file. Prune printed `worktree … removed; record deleted` for both, and both `notes.txt` files were gone.
   - On the base, Git refuses this removal and keeps everything. This is the case you named: a record edited by hand to an empty branch while its worktree holds a branch checkout. It is also the review criteria's "something can lose the owner's work … without Git's own safety".
   - Anyone can cause it: a hand edit, a broken record, or the worker's own agent, which may write its record folder (`writable` returns `record`, `job-sandbox.ts:77`).
   - The `kind` field cannot be trusted either, for the same reason. A safe test is Git's own answer: `git -C <root> worktree list --porcelain` shows the worktree as `detached`, with no `branch refs/heads/…` line. This runs nothing inside the worktree.
   - The new test covers only a real review and a worker with an intact record. It has no case for a broken or edited record, which the styleguide's edge-case rule asks for.

## Notes

- (risk) `packages/core/test/testing.test.ts:126-130`: the changed assertion hides no lost behaviour. It still pins the cleanup hook's text first and then the removal, so the order "hooks before the worktree goes" is still covered. Only the keep, which is now intended, became a removal.
- (minor) `packages/core/src/job-records.ts:164-166`: the planted-config check still runs before any removal for both kinds. The new test keeps both jobs under `filter.x.clean` and asserts both worktrees exist, so the order is held.

The remote prune path (`remote-job.ts:92`) is already F1 in `findings.md`; nothing new to add.

## Checks (on `f19273dc`)

- `npm run check`: passed, no tsc errors.
- `npm test`: 2052 tests, 1987 pass, 0 fail, 65 skipped.
- `npm run mutate`: 3 mutants, 3 caught, 0 survived.
- Throwaway probe (`--test-name-pattern ZZPROBE` in `packages/core/test/job-records.test.ts`, then restored): both dirty workers, one with `branch` emptied and one with it deleted, were removed along with their uncommitted files.

FAIL