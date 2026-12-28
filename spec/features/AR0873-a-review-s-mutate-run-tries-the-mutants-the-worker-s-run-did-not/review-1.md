# AR0873 - Review 1

- Job: 2026-12-28-review-bc091e8f
- Branch: arthur/2026-12-28-worker-1d66a1c2
- Commit reviewed: bd1a47849b1b7665319584a06b2b330e10745d70
- Verdict: PASS

## Final message

No blocking findings. The code in `test/mutate.ts:116-120` is the ticket's "After" text exactly, and it does what the Goal asks. The regex matches real job ids (`<date>-<kind>-<8 hex digits>`, `packages/core/docs/commands/spawn.md:5`). `ARTHUR_JOB` reaches the script because `npm run mutate` runs plain `node test/mutate.ts` without the test kit. In this review job, `npm run mutate -- --max 1` printed `mutate: a review's run, mutants 2 to 2 of 17`.

Done means:
- **Ranges:** the new test covers more than, exactly and fewer than `--max` mutants left, and a total of at most `--max`. It also covers a worker's job, a run outside a job, and a worker id that contains `-review-<hex>`.
- **Resume:** a cut review run goes on in its own range in the test. My own full run was cut at 14 of 17, and the second call finished it.
- **Docs:** `verify.md` step 3, `reviewer.md` and `README.md` say which mutants a review takes and that the worker's survivors come from its final message. My search found no line left untrue.
- **The line the worker asked about:** `packages/delivery/docs/commands/review-needed.md:46` can stay. It describes the worker's run that the review gate counts, and that run still starts at the newest commit's hunks.

## Notes

- (minor) test/mutate.ts:118: overlap when the two jobs use different `--max`. The offset comes from the review's own `--max`, so after a worker's `--max 233` a default review takes 101 to 200, which the worker already tried. This follows the approved Scope, and no doc line says to pass the worker's `--max`.

## Checks, all on `bd1a4784`

- `npm run check && npm test`: `tsc` printed no errors; 2547 tests, 2481 passed, 0 failed, 66 skipped.
- `npm run mutate`, two calls:
  - First call: 14 mutants, 14 caught, 0 survived, 3 not run (time).
  - Second call: 17 mutants, 17 caught, 0 survived. The branch has only 17, so this is the worker's set and matches its result.
- `npm run mutate -- --max 1`: mutant 2 of 17, 1 caught, 0 survived, 16 not run (`--max 1`).
- Eight mutations by hand of `test/mutate.ts:118-120`, each run against the new test, all caught:
  - the regex's `$` dropped
  - `Math.max(0, …)` dropped
  - `Math.min` reduced to `max`
  - `Math.min` reduced to `mutants.length - max`
  - `-review-` changed to `-worker-`
  - the slice put back to `(0, max)`
  - the `from > 0` condition dropped
  - the range line removed
- The checkout is clean after restoring each mutation.

PASS