# AR0862 - Review 2

- Job: 2026-12-24-review-742da71e
- Branch: arthur/2026-12-24-worker-88769e7c
- Commit reviewed: e78d088df35e1e6eec241a2b8752c995fd365dae
- Verdict: PASS

## Final message

No blocking findings. The branch meets each Done means point, and the CI failure that followed review 1 is fixed.

- **Refusal:** `killed` in `test/mutate.ts` counts a mutant as caught only after `unchanged` has passed the failing tier on the restored file. It uses the same `failing` function, so the scope and the kind of TMPDIR are the same. A failure there exits 2, names the files and prints no count.
- **Once per file, within the deadline:** `sound` limits the unchanged run to one per test file and call, and that run gets the same `end`. Removing the unchanged run, the refusal or the filling of `sound` each fails tests.
- **Hard link:** the cause is confirmed. Inside this job, `meta-ads-campaign.test.ts` fails with `EXDEV` under the base's `SCOPE` and passes under the tip's. The test file is unchanged.
- **CI fix, new since review 1:** `unreported` removes the test reporters and their destinations from `NODE_OPTIONS` and keeps the other options. With `ci.yml`'s options, all 26 tests of `test/mutate.test.ts` pass on the tip. With the filter taken out, 20 of the 26 fail.
- **Survivors:** I got the same five as the worker, and none is a missing test.
  - `:324` restores an unused parameter.
  - `:47` with exit 124 or 126 still ends as 125, through `except BaseException`.
  - `:47` with `restrict_self` flag 1 changes only audit logging. I take this from Landlock's documented flags and did not test it.
  - `:29` adds only an `undefined` line, which matches no test path.
- **Scope of the diff:** four files, all within the ticket or explained in the final message. The README line matches the behavior, and I found no stale line about mutate in the search results I read (the first 20 of 36 matching files).

## Notes

- (minor) test/mutate.ts:280: a refusal drops the call's progress. `refuse` exits before `mutate-resume.json` is written, so one flaky unchanged run late in a call loses the mutants that call tried (already in review 1).
- (minor) test/mutate.ts:276: only files not yet proven run together. A file that fails only beside another file of its tier can pass its unchanged run without it. This is by reading, not reproduced (already in review 1).
- (minor) test/mutate.ts:302: an option name with a backslash escape inside quotes (`"\--test-reporter"`) is not recognized and stays in `NODE_OPTIONS`. Nobody writes it that way, and the result would be a refusal, not a false catch.
- (minor) .github/workflows/ci.yml:35: the tip has not run on GitHub's CI, as the worker says. I checked only the same `NODE_OPTIONS` locally.

## Checks

All ran on `e78d088df35e1e6eec241a2b8752c995fd365dae`, inside this job.

- **`npm run check && npm test`:** `tsc` printed no errors. 2419 tests, 2353 pass, 0 fail, 66 skipped.
- **`npm run mutate`:** four calls, until no `not run (time)` was left: `100 mutants, 95 caught, 5 survived; 35 not run (--max 100)`. This matches the worker's result.
- **`test/mutate.test.ts` with `ci.yml`'s `NODE_OPTIONS`:** 26 tests, 26 pass, 0 fail, 0 skipped, exit 0, no `::error` line. My first run of this showed 20 failures because I had started it alongside the hand mutations, and it ran on the unfiltered mutant. The result above is the rerun, alone on the clean tip.
- **Hand mutations, each against `test/mutate.test.ts`:** all 13 were caught.

| Mutation | Failing tests |
|---|---|
| `NODE_OPTIONS` not filtered | 1 |
| all of `NODE_OPTIONS` dropped | 1 |
| a reporter's separate value kept | 1 |
| the word after `=value` dropped too | 1 |
| destinations not matched | 1 |
| `_` not accepted in names | 1 |
| quotes left in the name | 1 |
| no escapes inside quotes | 1 |
| quotes do not group words | 1 |
| no unchanged run | 7 |
| no refusal | 3 |
| `sound` never filled | 2 |
| no link right in the domain | 23 |

- **`unreported` against a script copy of Node's word splitting, written from memory:** 229,969 random valid inputs, 189 distinct ones differ. The 12 shortest, the only ones I read, were all contrived: an escape inside the quoted option, an empty value, or a reporter option in the value's place.
- **`meta-ads-campaign.test.ts` run directly under each `SCOPE`:** base 13 of 14 pass, with `EXDEV` on the hard link; tip 14 of 14 pass.
- **Not repeated:** the worker's run of every package's tests under the new `SCOPE`.
- **Checkout:** clean after the mutations, and no mutate process is left running.

PASS