# AR0799 - Review 1

- Job: 2026-12-17-review-deb7fbef
- Branch: arthur/2026-12-17-worker-90642595
- Commit reviewed: 6eebf71ada44d7f07ffbdf07bb02b3524cd489b1
- Verdict: FAIL

## Final message

I'm failing this branch. One mutation of the alert levels, and two of the path filters, leave every test passing. The rest of the five risks you listed hold up: the tests catch a mutation of each one I tried.

1. **The level after a 95% alert isn't tested.** `packages/resources/src/disk-watch.ts:31`: replacing `Math.max(had, 1)` with `1` leaves all 5 tests in `disk-watch.test.ts` passing. With that change, a filesystem that already got its 95% alert and then drops to 87–94% falls back to level 1. That sends another 85% alert and runs `disk.reclaim` again. That breaks the rule of one alert each at 85% and 95%, then one back under 80%. The test goes 86, 87, 95, then 79, and never stops between 85% and 94% after a 95% alert.

2. **Missing paths are never tested.** `packages/resources/src/disk-watch.ts:112`: removing `.filter((path) => existsSync(path))` leaves all 5 tests passing. Without the filter, one `resources.disk` path or home that doesn't exist makes `df` fail. Every watch then stops with "df failed" and no filesystem is watched. The doc promises "each one that exists"; no test has a missing path.

3. **Only `arthur-*` folders should be measured, and no test shows it.** `packages/resources/src/disk-watch.ts:101`: replacing `name.startsWith("arthur-")` with `true` leaves all 5 tests passing. `du` would then measure every folder in the temporary folder, under the label `<tmp>/arthur-*`. That gives wrong "Largest" lines and a slower `du`. No test puts a non-`arthur-` folder there.

## Notes
- (bug) packages/resources/src/disk-watch.ts:115-119: once a level rises, the second `measure`, `groups()` (its `readdirSync`) or a `du` that throws drops the alert entirely. The level isn't recorded, so the next watch reruns reclaim and the alert can fail again. A `df` that hangs 10 s on a full disk ends with `exit code null`, which holds the alert back for as long as it keeps happening. The plan only promises the alert is never held back by `du`.
- (risk) packages/resources/src/disk-watch.ts:114: `disk.reclaim` runs before the alert with no time limit. A reclaim that takes minutes delays the 85%/95% alert by the same amount, while the ticket asks for it "early, while there is room to write". This order is what the plan describes.
- (risk) packages/resources/src/disk-watch.ts:47-48: one `df` line the pattern can't read throws for the whole watch, so a single odd filesystem (one whose `df -Pi` prints `-` columns) stops the watch of every filesystem, both kinds.
- (minor) packages/resources/src/disk-watch.ts:28: the use is rounded down, while `df`'s Use% is rounded up. A disk `df` shows at 85% can read 84% here and get no alert. The doc states the rounding.
- (minor) packages/resources/src/disk-watch.ts:110: if neither the home nor the temporary folder exists, `df` runs with no path and lists every mount, which reads as "not POSIX df -P output".

## Checks (all on 6eebf71a)
- `npm run check`: tsc exited 0.
- `npm test`: 2105 tests, 2040 pass, 0 fail, 65 skipped.
  - The structure test passes; no resources file is yellow.
  - `df -i /` stayed at 40–41% throughout (8323072 inodes, about 4.97M free).
- `npm run mutate`: 100 mutants, 95 caught, 5 survived, 130 not run.
  - The survivors are `said`/`busy` set to `[false]`, `DU_SECONDS` 29/31 and `DF_SECONDS` 9/11.
  - None of these are key behaviors; that matches the worker's report.
- Hand mutations, each run with `node --import @arthur/core/testing --test packages/resources/test/disk-watch.test.ts`, each restored with `git checkout -- packages/resources/src/disk-watch.ts`; the tree is clean afterwards.
  - Survived (all 5 tests pass): `Math.max(had, 1)` replaced by `1`; the `existsSync` filter on the `df` paths removed; `startsWith("arthur-")` replaced by `true`.
  - Caught by 1 test each: `< 80` changed to `<= 80`; the per-filesystem dedup in `measure` removed (all 5 tests fail); the `lines.length !== paths.length` check removed; the `code === null` du cut removed.
  - Caught: `level === had ||` removed (all 5 tests fail).
  - Caught by 1 test each: the once-an-hour hold disabled; the stderr "said once" guard removed; the freed amount set to 0.
  - Caught by 2 tests: the `channel.alert` rejection catch removed.

FAIL