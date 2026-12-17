# AR0799 - Review 3

- Job: 2026-12-17-review-d55abc14
- Branch: arthur/2026-12-17-worker-90642595
- Commit reviewed: 0b0099cd21906f2b1d69f99ba80384555053ffcb
- Verdict: PASS

## Final message

I found no blocking findings in `0b0099cd`. The three findings from the earlier FAIL each have a test that fails when the line is removed. Once a level rises, its alert now goes out even if the second df, the folder listing or du fails or hangs, and the level is kept.

**1. The three earlier findings.** I made each mutation by hand, ran `packages/resources/test/disk-watch.test.ts`, and restored the file afterwards. Each one fails the test "space and file slots, each filesystem on its own":
- `Math.max(had, 1)` → `1` (the level after a 95% alert).
- The `existsSync` filter removed from the df paths (a missing path).
- `name.startsWith("arthur-")` → `true` (only `arthur-*` folders measured).

**2. The alert always goes out.**
- **First df fails or hangs:** there is no reading to alert on. `measure` throws and `tick` writes one stderr line. The doc says no alert goes then.
- **Second df fails, or is cut after 10 s:** the rejection becomes `what that freed not measured: <why>` (`disk-watch.ts:118`). Removing that handler makes "once a level rose its alert goes..." fail.
- **Folder listing or du fails:** `Promise.try(...).catch(...)` gives `Largest: not measured: <why>` (`disk-watch.ts:121`). Removing the `.catch` fails the same test.
- **du hangs:** a hung du returns code `null` and becomes `not measured, du cut after N s` (`:66`). Removing that line fails the du-cut test.
- **The level is kept:** it is recorded and the alert sent for every due use, before the awaited "Largest" line (`:122-124`). The test checks that the next watch sends no second alert and runs no second reclaim.
- **One unreadable df line:** it is skipped for its filesystem and kind (`:47-50`). Turning `continue` into a throw fails the "a df line that is no POSIX df -P line skips its filesystem" test.

**3. No process is left after a 10 s or 30 s cut.**
- `execute` in `packages/core/src/job-machine.ts` sends SIGKILL to the child it started and closes its pipes. df and du are spawned directly, with no shell, so there is no grandchild to orphan.
- The test's fake du hangs with `exec sleep 30`, so the killed pid is the `sleep` itself.
- After the runs, `pgrep -af "sleep 30"` showed only an unrelated `sleep 300`.

**Other checks.**
- **Changelog and docs:** CHANGELOG.md is written by the coordinator's "merged" commits, so the worker not touching it is expected. The `channel.alert` and `disk.reclaim` rows in `docs/plugin-api.md` belong to T1 and T2, which are not on main yet.
- **Other mutations:** the hourly limit, the 85% and 80% thresholds, the `level === had` check, the busy skip, the five-largest cut, removing the "say once" reset, and removing the per-filesystem dedupe each made at least one test fail.

## Notes
- (risk) packages/resources/src/disk-watch.ts:116: `disk.reclaim` runs before the alert with no time limit. A reclaim of a million file slots, which the code's own comment says takes minutes, holds the alert back for that long. The plan sets this order and the earlier review left it as a note; it is noted again because the ticket has no `findings.md`.
- (minor) packages/resources/src/disk-watch.ts:130: changing `Math.max(0, later.free - use.free)` to `later.free - use.free` passes all 7 tests. If the disk fills more between the two df runs, the alert could say "that freed" a negative amount, and no test covers it.
- (minor) packages/resources/src/disk-watch.ts:13-14: the `DF_SECONDS` and `DU_SECONDS` ±1 mutants survive. du's limit can be passed in and its cut is tested at 1 s; df's 10 s cut cannot be passed in and is not tested.
- (minor) packages/resources/src/disk-watch.ts:111: if neither the home nor the temporary folder exists, df runs with no path. The watch then stops with "not one line per path" (the worker already says this).

## Checks (on 0b0099cd)
- `npm run mutate`: 100 mutants, 95 caught, 5 survived (`DU_SECONDS` 29 and 31, `DF_SECONDS` 9 and 11, `busy` left out); 138 not run (`--max 100`). This matches the worker's report.
- Hand mutations, 16 in all, each run with `node --import @arthur/core/testing --test packages/resources/test/disk-watch.test.ts`: 15 caught, 1 survived (the `Math.max(0, …)` note above). The file was restored with `git checkout` and the tree was clean afterwards; the unmutated file passes 7 of 7.
- `npm run check`: tsc passed.
- `npm test`: 2107 tests, 2042 pass, 0 fail, 65 skipped. The structure test passes and `disk-watch.ts` is not yellow.
- `df -i /` stayed between 40% and 41% used during the runs.

PASS