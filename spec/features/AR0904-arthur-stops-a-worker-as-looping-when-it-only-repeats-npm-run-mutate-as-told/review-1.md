# AR0904 - Review 1

- Job: 2026-12-30-review-2e63ffa0
- Branch: arthur/2026-12-30-worker-625a82b9
- Commit reviewed: 900b0c0a662666b74addaa729b4e416eb5462bab
- Verdict: FAIL

## Final message

## Findings

1. **`packages/core/test/run-record.test.ts:81` (with `packages/core/src/run-record.ts:73`): the branch leaves "a successful call is no failure" untested.**
   - **Mutation:** change `if (!event.failed || ended === undefined) failures = 0;` to `if (ended === undefined) failures = 0;`. On the tip the whole core package still passes: 670 tests, 648 pass, 0 fail, 22 skipped.
   - **The branch caused this:** the same mutation on the base's source and tests is caught by "another call, a successful one, ...", with actual `[1, 'edit src/cart.ts']` and expected `[0, '']`.
   - **Why the test went blind:** output is now part of the comparison. The row `["the same call, passed", call("edit", EDIT, false)]` prints the default `ok`, while the failed calls print `Nothing applied.`. The differing output resets the count, so the error flag is never what decides.
   - **Why it matters:** with that condition gone, five identical successful calls with the same output are told as a loop. I ran this with five `git status` calls: mutated gives 1 loop, the tip as written gives 0. A regression here would stop healthy jobs and lose their final message, the very harm this ticket fixes.
   - **What it breaks:** the ticket's third Done means point says a successful call starts the count again. `review.md` fails a branch when the tests miss a mutation of a key behavior (condition removed).
   - **Fix:** make the passed call print what the failed ones print, `call("edit", EDIT, false, "Nothing applied.")`. A case of five identical successful calls that are no loop would cover it directly.

The code itself is correct on the tip; only this test gap blocks the merge. The rest of the diff does what the ticket asks. The three things left out of the comparison beyond `Wall time` have a sound reason in the final message. In this session omp also added the busy-shell line and changing `artifact://` numbers.

## Notes

- (minor) packages/core/src/run-record.ts:17: a command's own line that matches omp's exactly is left out too. A command that itself prints only `Wall time: <n> seconds`, with a changing number, still counts as repeating.

## Checks

All on `900b0c0a` unless said otherwise.

- **`npm run check && npm test`:** `tsc` clean; 2631 tests, 2565 pass, 0 fail, 66 skipped. This matches the worker's claim.
- **`npm run mutate`:** 24 mutants, 23 caught, 1 survived, none left unrun. The survivor is `agent-stream.ts:9: hunk reverted to the base`. It is equivalent, as the worker says: the line is only a type.
- **Mutations by hand, run against `run-record.test.ts` and `limits.test.ts`:** 13 tried, 12 caught.
  - Caught, comparison: blank lines kept, omp's lines kept, artifact number kept, busy-shell line kept, no `^` anchor, no `$` anchor, output not compared, raw output compared.
  - Caught, other rules: limit 6, limit 4, loop told more than once, no guard for a missing result.
  - Survived: the success condition, finding 1.
- **Whole core package under the surviving mutation:** my first run was void because its `TMPDIR` had been deleted and every file failed to load. The rerun gave the counts in finding 1.
- **New tests on the base's source:** 4 of 25 fail, the moving-output job with `limit: loop`, as the worker claims.
- **Stale lines:** the worker's seven search counts reproduce (9, 8, 8, 3, 6, 2, 1). I found no doc, role, criteria file or comment that still gives the old rule.
- **Tree:** every mutation was restored; `git status --short` is empty and HEAD is `900b0c0a`.

FAIL