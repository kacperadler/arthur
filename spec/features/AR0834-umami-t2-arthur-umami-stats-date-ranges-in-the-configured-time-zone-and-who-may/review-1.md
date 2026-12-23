# AR0834 - Review 1

- Job: 2026-12-23-review-a356ed18
- Branch: arthur/2026-12-23-worker-9c1d57a6
- Commit reviewed: d752730e82ad219fb52edfb8c6d8d7559b314d22
- Verdict: FAIL

## Final message

The code behaves correctly everywhere I ran it. It fails on missing tests only: three mutations that change what `stats` prints pass the whole umami suite. The worker's run stopped at 100 of 233 mutants, so it never reached them. A few extra test rows fix all three; no source change is needed.

## Findings

1. **`packages/umami/src/umami-command.ts:103`: no test covers an average visit length of two minutes or more.**
   - Mutation: `Math.floor(whole / 60)` → `Math.floor(whole / 59)`. It survives `npm run mutate -- --max 233`, and all 27 umami tests still pass with it.
   - Average visit length is one of the five numbers Done means names. The longest one tested is 1m 35s, so a wrong minute count goes unseen: 178 s would print `3m 58s` instead of `2m 58s`.
   - Fix: a row with `totaltime / visits` = 178, expecting `2m 58s`.

2. **`packages/umami/src/umami-command.ts:89`: the bounce rate's scale is not pinned.**
   - Mutations: `rate * 100` → `rate * 99` and → `rate * 101`. Both survive, with 27 of 27 tests passing.
   - This is also a Done means number. The tests use only 40% and 0%, where rounding hides the error. When every visit bounces, the mutants would print 99% or 101%.
   - Fix: a row with `bounces` equal to `visits`, expecting `100%`.

3. **`packages/umami/src/umami-range.ts:19`: the today boundary of the "in the future" refusal is not tested.**
   - Mutation: `first > today ? "--from" : "--to"` → `first >= today ? …`. It survives, with 27 of 27 tests passing.
   - `--from <today> --to <tomorrow>` would still be refused, but the message would blame `--from`, which is valid. The tip correctly names `--to`.
   - Fix: a refusal row `--from 2026-12-23 --to 2026-12-24`, expecting the `--to` message.

The other three survivors, all at `umami-range.ts:31`, are equivalent and need no test: dropping the date regex, `"1970-01-0"` and `"1970-0-01"`. I compared each with the original on 1610 words, including extended years and malformed dates, and found no difference.

## Notes

- (minor) packages/umami/src/umami-range.ts:22: a day the zone skipped entirely gives a reversed range. `Pacific/Apia` 2011-12-30 gives an `endAt` 1 ms before `startAt`. It is a historical case with no practical effect.
- (minor) packages/umami/docs/commands/umami.md: a website reset in Umami inside the range is not mentioned. v3.4.1's `setWebsiteDate` moves the start to the reset date, so the header would name more days than were counted. I read this in the source and did not run it.

## What holds

- **Scope and plan:** the diff follows the approved T2 entry. The one file outside the Scope's list is `docs/plugin-api.md`, whose `coordinator.context` row had to change.
- **Umami's behavior:** the source at tag v3.4.1 confirms the worker's claims. `getCompareDate` counts the previous period in whole minutes, `stats` accepts `timezone` and `compare`, and `db.ts` turns big integers into numbers.
- **Who may run it:** removing the agent check by hand makes a test fail, and so does dropping the `timezone` parameter.

## Checks (on d752730e)

- `npm run check && npm test`: `tsc` printed no errors; 2284 tests, 2218 pass, 0 fail, 66 skipped. This matches the worker's numbers.
- `npm run mutate`: 100 mutants, 100 caught, 0 survived, 133 not run (`--max 100`). This also matches.
- `npm run mutate -- --max 233`: 233 mutants, 226 caught, 7 survived. Four are findings 1 to 3 and three are equivalent.
- Hand mutations on `packages/umami/test`: the four from findings 1 to 3 each gave 27 pass, 0 fail. The two under "Who may run it" each gave 1 fail. All were restored.
- Real CLI in a temporary folder, with stub `orchestration` and `projects` plugins and the fake Umami:
  - Exit 0: default range, 2026-03-29 with `--compare yoy` (23 hours sent), 2026-10-25 (25 hours sent), today so far, a role agent on its own project, and `--help`.
  - Exit 1, one line each: a project without a piece, `--days 400`, an agent on another project, `--to` tomorrow, and a call inside a job.
  - Exit 2 with the usage text: an unknown flag.
- No authenticated call to a real Umami server was made.
- The throwaway smoke test is removed and `git status` is clean.

FAIL