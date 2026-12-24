# AR0858 - Review 3

- Job: 2026-12-24-review-b7ff74c7
- Branch: arthur/2026-12-24-worker-f961334e
- Commit reviewed: a10bf8c0a2c9d79c23141283b713cdc34264abf4
- Verdict: PASS

## Final message

## Findings

None block the merge. Both findings and all three notes of review 2 are fixed: I repeated each of those mutations and a test now fails for every one. Since review 2's commit, the only changes in `packages/marketing-meta` are to tests.

I found no fault against the ticket's Done means. The `ads add` refusal, the `ads report` rule, the 3108 budget and "122 to 129 built" are all in the ticket's Decisions.

## Notes

- (minor) packages/marketing-meta/src/ads-outcomes.ts:55: the repeated search for child processes is not tested. Limiting it to one round (`size !== ours.size` to `size === 0`) passes `meta-ads-stats.test.ts`; it only matters when a child's pid is lower than its parent's.
- (minor) packages/marketing-meta/src/ads-outcomes.ts:49: the repeated sweep is not tested. `pass < 5` to `pass < 1` passes the same file; the worker's message says so.

## Checks

All on `a10bf8c0a2c9d79c23141283b713cdc34264abf4`.

- **`npm run check && npm test`:** the type check passed. 2426 tests: 2360 pass, 0 fail, 66 skipped, matching the worker's numbers.
- **`npm run mutate`, 4 calls until none was left for time:** 100 mutants, 100 caught, 0 survived, 126 not run (`--max 100`). Review 2 found this check unreliable for this package (AR0862), so I relied on the hand mutations.
- **Hand mutations:** 46 valid ones, 44 caught; the 2 survivors are the notes above.
  - The first 43 ran against six `meta-ads-*` test files, which pass unchanged (105 of 105). One of them was a syntax error, so I redid it correctly and it was caught.
  - That redo and 3 extra mutations ran against `meta-ads-stats.test.ts` alone.
  - They covered name holding and refusals, `constructor`, unprinted output, the 60 s limit, refused campaigns, visitor text and its limits, and the shared sign-ups rules.
- **The real 60 s limit:** I ran `signups()` through `npm run signups`, with a plain child, a detached one and a detached one with an empty environment. All five processes were alive at 10 s and gone after the answer at 60 s. The made-up password was not in the answer.
- **`arthur meta --help`:** not verified. This checkout has no `arthur.config.ts`, and with a temporary one Arthur refuses to load another project inside a job. I read the doc page's full diff instead.
- **State left behind:** every mutation was restored, `git status --short` is empty, my temporary files are removed, and I found no process of mine still running.

PASS