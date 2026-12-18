# AR0811 - Review 3

- Job: 2026-12-18-review-58c33c73
- Branch: arthur/2026-12-18-worker-b949669b
- Commit reviewed: 30a2b23837839c0b754f2d2aae2a8ed2242960b9
- Verdict: PASS

## Final message

The branch is ready to merge. All four risks you named hold up. I found no blocking findings.

1. **A continue refused by the wrapper wait spends nothing** (`job-control.ts:128`). `await passed.spend()` runs after the wait loop. I moved it to just after `steps.prepare`, before the loop, and the test "…refuses to start a second one beside it, spending nothing" failed with `actual: [ 0, [ '2026-10-16-worker-f99b4bd1' ] ]`.
2. **F1 still holds, here and on another machine.** The continue's spend comes before `startedThere`, the record writes and `moveJob`. A throw from it leaves the record as it was, and the `finally` releases both locks because `failed` is still `"refused"`.
   - Moving the spend before `steps.prepare`, or after `moveJob`, fails the test "a continue's returned function runs after its prepares…". The after-`moveJob` move also fails the other-machine test in `machine-spawn.test.ts`.
   - Moving it after `startedThere`, so the other machine starts first, fails "a continue on another machine whose check's returned function throws…".
3. **A spawn spends after its prepares** (`jobs.ts:157-158`), inside the inner `try`. A spend that throws removes the worktree and record and adds "the job's worktree and record were removed" to the error.
   - Moving the spend before `prepared` fails the worktree/prepare test in `jobs.test.ts`.
   - Deleting it fails both spend tests.
   - Moving it outside the cleanup `try`, before `job-started`, fails "a check's returned function runs only when every check passed…", because the record is no longer removed.
   - Dropping the `pluginStep` wrapper in `spawn-check.ts:31` fails the same test, which checks the message.
4. **The docs match the code**: `spawn.md`, `continue.md`, `decision.md`, `plugin-api.md` (the `beforeSpawn` and `SpawnCheck` rows and the new AR0811 entry), the `Spawn` comment at `jobs.ts:45`, and the comment in `decision-use.ts`. The old AR0786 entry in `plugin-api.md` still says "still under the spawn lock". It is a history entry, and the AR0811 entry right below it replaces it.

**Departures from the ticket's Done means.** The ticket puts the spend "beside the `release()`" and the continue's spend "once its record is back to `working`". The branch does neither. The worker's message gives F1, the first review and your steer as the reason, the AR0811 entry in `plugin-api.md` records it, and your point (3) accepts where the spawn's spend now sits.

**The 5 mutate survivors are type-only or make no difference at runtime:**
- `job-control.ts:97`, the `spend` member of the `steps.check` type: only a type, which Node strips before running. Without it, the `passed.spend()` call no longer type-checks [INFERENCE, not run].
- `spawn-check.ts:15`, comment lines and the return type of `pass`: also type-only.
- `job-control.ts:97`, `Parameters<typeof launch>[7]` → `[6]` and → `[8]`: `tsc` rejects both. I ran it on each: TS2345 at `job-control.ts:141`, and TS2493 plus TS2322 at `jobs.ts:116`.
- `jobs.ts:116`, `job.free || decision === undefined` → `job.free`: no effect. Orchestration's check (`decision-use.ts:19-20`) destructures `decision` and tests `=== undefined`, so a `decision: undefined` key acts the same as no key.

## Notes
- (risk) `packages/core/src/job-control.ts:128-129`: a continue on another machine spends before `arthur remote-job continue` runs over SSH. If that machine is out of reach, refuses there, or its wrapper does not start, the owner's decision is used up anyway. That is the ticket's "machine offline" case, fixed for spawns but not for these continues. `continue.md` says so, and `findings.md` has no entry for it.
- (risk) `packages/core/src/jobs.ts:168`: a spawn on another machine spends before `launchThere`, so a launch that fails there still uses up the decision.
- (minor) `packages/core/src/jobs.ts:155-158`: the spend now runs after `release()`, outside the spawn lock. A second spawn with the same `--decision` can pass the checks meanwhile and build a worktree, a record and its prepares before `wx` refuses it. Nothing is spent twice, but that work is wasted.

## Checks (on `30a2b238`)
- `node --import @arthur/core/testing --test packages/core/test/job-control.test.ts`: 42 tests, 40 passed, 0 failed, 2 skipped.
- `node --import @arthur/core/testing --test packages/core/test/jobs.test.ts`: 14 tests, 14 passed.
- `node --import @arthur/core/testing --test packages/core/test/machine-spawn.test.ts`: 18 tests, 17 passed, 1 skipped (no systemd user manager).
- `node --import @arthur/core/testing --test packages/orchestration/test/decision-use.test.ts`: 14 tests, 14 passed.
- `node --import @arthur/core/testing --test test/structure.test.ts`: 20 passed, 0 failed.
- `npm run check`: `tsc` passed with no errors.
- I made 9 mutations by hand, listed above. The tests caught every one, and I restored each with `git checkout --`; `git status` is clean.
- Following your instruction, I did not run `npm test` (the full suite) or `npm run mutate`.

PASS