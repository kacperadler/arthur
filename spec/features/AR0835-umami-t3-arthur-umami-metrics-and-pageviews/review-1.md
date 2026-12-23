# AR0835 - Review 1

- Job: 2026-12-23-review-74e719e7
- Branch: arthur/2026-12-23-worker-fed50f9b
- Commit reviewed: 5bb72061be34d7e334a2b8c2b5519cdae679932c
- Verdict: PASS

## Final message

No finding blocks the merge. The diff meets every Done means point in the ticket, and the plan's T3 entry.

- **Umami's behaviour:** I read the v3.4.1 source for the points the code relies on, and it holds.
  - All 23 types are in `EVENT_COLUMNS` or `SESSION_COLUMNS`, or are `channel`.
  - `y` is serialized as a number on both database paths.
  - Bucket dates start with the local `YYYY-MM-DD`.
  - `getAllowedUnits` keeps `day` up to 62 days and `month` up to 366 days.
- **Additions beyond the plan:** the country on `city` rows, the refusal of unreadable `pageviews` rows and the two role lines each have a reason in the final message, and each is small.

## Notes

- (risk) packages/umami/src/umami-reads.ts:11: The line budget has 78 lines left for T4, not the 108 the final message says. `wc -l` gives 542, but `test/structure.ts` counts by width (a line over 160 characters counts more than once), which gives 572 of 650. The plan estimates T4 at about 80 lines, so it may need a budget raise.
- (minor) packages/umami/test/umami-stats.test.ts:192: The first usage line is no longer pinned. The old test compared the whole `USAGE`; now lines 2 to 4 are pinned, and changing `usage: arthur umami sites` to `usage: arthur umami site` passes all 40 umami tests.
- (minor) packages/umami/docs/commands/umami.md:82: `pageviews` prints 0 for days before a website's reset in Umami. `setWebsiteDate` moves the start of the range forward; the `stats` section documents this, but the `pageviews` section says 0 is where Umami counted nothing.

`findings.md` does not exist for this ticket, on main or on the branch, so no note repeats an entry.

## Checks

All on `5bb72061`; `git status --short` was empty at the end.

- **`npm run check && npm test`:** `tsc` printed no errors. 2314 tests: 2248 passed, 0 failed, 66 skipped (the skips shown give no systemd user manager or no Unix sockets in this sandbox as the reason).
- **`npm run mutate -- --max 190`:** 190 mutants, 190 caught, 0 survived.
- **Hand mutations, umami tests (baseline 40 passed):** 14 of 15 were caught, and the survivor is the usage line noted above. The caught ones:
  - Limits: row limit 51, default 11, 61 and 63 buckets, and the local row cut removed.
  - Types: `distinctId` allowed, `query` allowed, and `screen` dropped.
  - Text cleaning: removed from `x` and from the country.
  - Other checks: the bucket check, `--unit`, the agent guard, and "so far".
- **Size:** every umami source file is green; the largest is `umami-command.ts` at 170 lines by `wc -l`.
- **Real CLI, not exercised:** I ran `arthur umami` nine ways in a temporary folder against a local stand-in server. Each time the CLI answered `inside a job, not loaded: umami` and sent no request. I did not bypass that guard, so the worker's own CLI run is not reproduced. The behaviour is confirmed only through the fake-host tests.
- **Live server:** nothing ran against the owner's Umami.

PASS