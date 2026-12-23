# AR0834 - Review 2

- Job: 2026-12-23-review-6e50a343
- Branch: arthur/2026-12-23-worker-9c1d57a6
- Commit reviewed: 70e88d679f6dcfe13a6b9e20d876b38f85d56f93
- Verdict: PASS

## Final message

No findings. The three gaps review 1 failed the branch on are closed: each of its mutations now makes a test fail, and the branch meets every Done means point.

**What holds**
- **Numbers:** visitors, visits, pageviews, bounce rate and average visit length each print with their change. Zero visits prints `n/a`.
- **Ranges:** the default is the last 7 whole days up to yesterday. A reversed range, a future date, more than 366 days and a malformed date are each refused before any request. In Europe/Warsaw, 2026-03-29 is sent as 23 hours and 2026-10-25 as 25.
- **Who may run it:** the owner and the coordinator read any project; a project agent or role agent reads only its own. A project without a piece is refused naming its project file.
- **AR-D914 (landing page):** it picks the website id a project file names, so this branch needs no code for it.
- **Reset website, new in the docs:** v3.4.1's `setWebsiteDate`, `getCompareDate` and stats route match what the page says. I read the source and did not run it.
- **Shape rules:** the largest umami source file is 151 lines, and the package's 457 raw lines are under its 650 budget. There are no dependencies, and the only new import is `@arthur/core/clock`, a published export.

## Notes

- (minor) packages/umami/docs/commands/umami.md:41: `--compare yoy` can be an hour off local days, and the page says so only for `prev`. Umami's `subYears` moves the instants, so 2026-03-29 in Warsaw would compare with 2025-03-29 up to 22:59 local. This is worked out from the source, assuming the Umami server runs in UTC.
- (minor) packages/umami/src/umami-command.ts:85: `so far` is decided after Umami answers. A call for today that crosses local midnight would lose those words from its header.

## Checks (on 70e88d67)

- **`npm run check && npm test`:** `tsc` printed no errors; 2284 tests, 2218 pass, 0 fail, 66 skipped. This matches the worker's numbers.
- **`npm run mutate -- --max 233`:** 233 mutants, 230 caught, 3 survived, none left unrun. This also matches. I did not run the default 100-mutant call separately, since this run covers every mutant.
- **The three survivors** are all at `umami-range.ts:31` and change nothing. A word that gets past the dropped regex must still read back as the same 10 characters and sort from `1970-01-01` on. The two shortened limits differ only for days that do not exist.
- **Hand mutations:** 16, run against `umami-stats.test.ts` and `umami-command.test.ts`; each made at least one test fail. They cover review 1's findings, the agent check, the default project, `timezone`, both divide-by-zero guards, the future, order and 366-day limits, the end at now, and the DST day end. All were restored.
- **Real CLI** in a temporary folder, with stub `orchestration` and `projects` plugins and the fake Umami:
  - Exit 0: the default range, both DST days (one with `--compare yoy`), the coordinator on another project, a role agent on its own project, and `--help`.
  - Exit 1, one line each: an agent on another project, a project without a piece, an unknown project, `--days 367`, `--from 2026-02-30`, and a call inside a job.
  - Exit 2 with the usage lines: an unknown flag.
- **Not checked:** no authenticated call was made to a real Umami server.
- **Clean-up:** the temporary folder is removed and `git status` is clean.

PASS