# AR0796 - Review 1

- Job: 2026-12-16-review-54c3695c
- Branch: arthur/2026-12-16-worker-268205e3
- Commit reviewed: e56e8354722029778695c63c7698adb86b5fe4c3
- Verdict: PASS

## Final message

I found no blocking findings. The branch does what AR0796 asks: on another machine, `arthur remote-job prune` adds `--force` only when the record's `branch` there is empty and `git worktree list --porcelain` there shows the worktree as `detached`. In every other case Git still refuses a worktree with changes.

- **`git worktree list` without `HOOKLESS`** (`packages/core/src/remote-job.ts:92`): leaving `HOOKLESS` out is safe, and I would not put it back. I ran `git worktree list --porcelain` with `GIT_TRACE=1` (git 2.43.0), with `core.fsmonitor` and `core.hooksPath` pointing at a program that logs each time it runs. Earlier in the same run, `git commit` started that program 4 times, so the hooks and fsmonitor were live. `worktree list` traced only `built-in: git worktree list --porcelain`, started no program and added nothing to the log. This matches `job-records.ts:170`, which runs the same plain command on this machine. Adding `HOOKLESS` back would change nothing a test could see, which is why mutate reported it as a survivor. The other git calls in `prune` (`update-ref`, and `worktree remove`/`prune` through `git()`) still use `HOOKLESS`, so `remote-job.md`'s claim that no hook or `core.fsmonitor` runs still holds.
  - **Not checked: the `refs/replace` part of the worker's claim.** Arthur's guard refused every way I tried to create a linked worktree or a replace ref in a temporary repo. `worktree list` prints HEAD as the hash in the ref and reads no object, so a replace ref should have nothing to act on there `[INFERENCE]`.
- **When it forces** (`remote-job.ts:93`): the condition is `branch === ""` plus an exact `detached` line in the porcelain block whose first line is `worktree <path>`. The new test in `machine-control.test.ts:229-247` covers three cases on machine gpu:
  - a review with a dirty checkout: removed, and its record deleted there and here;
  - a worker whose record branch was edited to empty, with its branch still checked out: kept, with Git's refusal;
  - a worker detached by hand, record branch intact: kept, with Git's refusal.

  Dropping either half of the condition makes one of the kept cases force, and the assertion catches it. Mutate found 0 survivors.
- **Docs:** `remote-job.md` and `prune.md` now say what the code does.
- **Budget raise 7692 → 7695:** the ticket's Decisions do not record it, and nothing requires them to. The styleguide puts a package budget raise in the merge's `outcome.md`; the Decisions are only required for a `RED_FILES` reason. The worker asked for it to go into AR0796's `outcome.md`.
- **No approved plan:** the ticket has no `- Plan: yes` line, so the "difference from the plan" the worker mentions is not a requirement. Their reason for it is given and holds.

## Notes
- (minor) packages/core/src/remote-job.ts:91: the comment says `git worktree list` "reads no object". I confirmed it runs no hook or fsmonitor; I could not test the replace-ref part (see above).
- (minor) packages/core/src/remote-job.ts:93: the path is matched by exact string, so a worktree path there that Git reports through a resolved symlink never forces. That fails safe and matches `job-records.ts`.

## Checks (on e56e8354)
- `npm run check`: tsc finished with no errors.
- `npm test`: 2078 tests, 2013 pass, 0 fail, 65 skipped.
- `npm run mutate`: the first run stopped on time (`7 mutants, 7 caught, 0 survived; 7 not run (time)`). The rerun ended at `14 mutants, 14 caught, 0 survived`, with nothing left unrun.
- The `GIT_TRACE` test of `git worktree list` described above, in a temporary folder that I deleted afterwards.
- `pgrep` after the runs: only Arthur's own job wrappers were running; the tests left no processes behind.

PASS