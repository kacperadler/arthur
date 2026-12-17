# AR0796 - Review 2

- Job: 2026-12-16-review-23bcdac9
- Branch: arthur/2026-12-16-worker-268205e3
- Commit reviewed: f9c11cd77356716f34cc9d2fc3362ba60239a75d
- Verdict: PASS

## Final message

No blocking findings. The merge with main is clean, 7700 is exactly the core line budget the structure test needs, and the prune fix is the same as at the last PASS.

**The merge (`f9c11cd7`, parents `e56e8354` and main `fbb6e043`)**
- **Nothing of main lost:** `git diff f9c11cd7^2 f9c11cd7` (main against the merge) shows only the branch's 5 files and 31 insertions and 7 deletions, the same as the review range. In `test/structure.test.ts` the only change against main is `core: 7697` to `core: 7700`.
- **The 7700 figure:** at the tip the structure test passes. Set to 7699, it fails with `packages/core: has 7700 source lines, over its line budget of 7699`, so 7700 is exactly the core line count. That is main's 7697 plus the branch's 3, and it matches the ticket's Decision of 2026-12-16 (7697 to 7700). `remote-job.ts` is not in the yellow list.
- **Prune fix unchanged:** `git diff e56e8354 f9c11cd7` changes nothing in `packages/core/src/remote-job.ts` or `packages/core/test/machine-control.test.ts`. In the docs it only brings in main's AR0786 lines in `continue.md` and `spawn.md`. `prune.md` and `remote-job.md` are as the branch left them.

**Against the ticket's Done means**
- **Force rule:** `remote-job.ts` adds `--force` only when the record's `branch` is empty and that worktree's `git worktree list --porcelain` entry there says `detached`. If the listing shows the path in another form (a symlinked root, for example), it finds no match and does not force, so it can only fail toward keeping the worktree.
- **Tests:** next to the worker case there is one for a dirty review checkout that is removed and its records deleted on both machines. It also covers a worker whose record's branch was emptied there, and a worker detached by hand: both are kept with Git's refusal.
- **Docs:** `remote-job.md` and `prune.md` now say the same thing.

## Notes
- (minor) `packages/core/src/remote-job.ts:92`: the `git worktree list` call runs without `HOOKLESS`, unlike every other git call in that file. The worker states why and says a throwaway script showed the call runs no program; I did not run that script myself.
- (risk) `packages/core/src/wrapper.ts`: my last `npm run mutate` run left a test's wrapper (pid 941100) and fake agent (pid 941400) running under `/tmp/arthur-test-opVcwi` once its time limit cut it. I stopped both and removed that folder. This is test or mutate cleanup outside the range, not this branch's code.

## Checks run on `f9c11cd7`
- `node --import @arthur/core/testing --test test/structure.test.ts`: passes. With the budget set to 7699 it fails as quoted above; I restored the file with `git checkout`.
- `npm run check`: tsc reports no errors.
- `npm test`: 2084 tests, 2019 pass, 0 fail, 0 cancelled, 65 skipped.
- `npm run mutate`: the time limit cut the first two runs (`6 caught; 8 not run (time)`, then `12 caught; 2 not run (time)`). The third finished: `14 mutants, 14 caught, 0 survived`.
- Inodes: `df -i /` stayed at 38-39% used (about 5.1M free) through every run, with no fast drop. `git status` is clean, and none of my test processes are still running.

PASS