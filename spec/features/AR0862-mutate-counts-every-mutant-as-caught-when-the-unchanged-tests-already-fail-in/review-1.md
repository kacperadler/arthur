# AR0862 - Review 1

- Job: 2026-12-24-review-d1c7e340
- Branch: arthur/2026-12-24-worker-88769e7c
- Commit reviewed: f34ad64353e7a9f0a299c69ad8bba8a73538ab48
- Verdict: PASS

## Final message

No blocking findings. The branch does what the ticket asks:

- **Refusal:** `killed` (`test/mutate.ts`) counts a mutant as caught only after `unchanged` has passed the tests that failed on it. That run comes after the file's bytes are back and uses the same `failing` function, so it has the same scope and kind of TMPDIR. If a test fails there, mutate exits 2, names the failing files and prints no count.
- **Once per file, within the deadline:** `sound` limits the unchanged run to one per test file and call. The run gets the same `end`, so its time counts toward the 1500 s. If the deadline cuts it, the mutant is reported as not run.
- **Hard link:** the cause is confirmed. Inside this job, the unchanged `meta-ads-campaign.test.ts` fails with `EXDEV` under the base's `SCOPE` and passes under the tip's. The signal scope still holds.
- **Survivors:** I got the same six as the worker, and each is equivalent:
  - `:314` only restores the old form of a line, with no change in behavior.
  - `:47` with exit 124 or 126 ends as 125 through `except BaseException`.
  - `:47` with `restrict_self` flag 1 only changes audit logging from ABI 7. I take this from Landlock's documented flags; I did not test it.
  - `:29` only adds an `undefined` line, which matches no test path.
  - `:275` changes a type, which is stripped at run time.
- **Scope of the diff:** four files, all within the ticket or explained in the final message. I found no line in the docs or roles that the change makes stale.

## Notes

- (minor) test/mutate.ts:275: a refusal drops the call's progress. `refuse` exits before `mutate-resume.json` is written, so one flaky failure in an unchanged run late in a call loses every mutant that call tried.
- (minor) test/mutate.ts:277: only files not yet proven run together. A file that fails only beside another file of its tier can pass its unchanged run without that file, and its mutants then count as caught. This is by reading, not reproduced, and it follows from the ticket's "at most once per test file".
- (minor) test/mutate.ts:30: the comment still says the domain "scopes only signals", though it now also handles links and renames. The next sentence explains that.

## Checks

All ran on `f34ad64353e7a9f0a299c69ad8bba8a73538ab48`, inside this job.

- **`npm run check && npm test`:** `tsc` printed no errors. 2418 tests, 2352 pass, 0 fail, 66 skipped.
- **`npm run mutate`:** four calls, resumed until no `not run (time)` was left: `100 mutants, 94 caught, 6 survived; 19 not run (--max 100)`. This matches the worker's result.
- **Hand mutations, each against `test/mutate.test.ts`:** all 11 were caught.

| Mutation | Failing tests |
|---|---|
| the base's `mutate.ts` under the new tests | 10 |
| no unchanged run | 7 |
| no refusal | 3 |
| `sound` never filled | 2 |
| the unchanged run repeats the whole tier | 1 |
| an unchanged run cut by the deadline counts as caught | 1 |
| the unchanged run gets 60 s past the deadline | 1 |
| the whole tier is named, not the failing files | 1 |
| no fallback when every file passed but the run failed | 1 |
| the domain also handles TCP | 2 |
| no signal scope | 4 |

- **`meta-ads-campaign.test.ts` run directly under each `SCOPE`:** base 13 of 14 pass, with `EXDEV` on the hard link; tip 14 of 14 pass.
- **Mounts:** a search of `packages/*/src`, `packages/*/test` and `test/` for mount commands (`mount`, `umount`, `unshare`, `bwrap` and similar) found none, so the worker's possible side effect on `mount` affects no test I could find.
- **Not run:** an end-to-end comparison of the base and tip `mutate` on a changed marketing-meta file in a temporary clone. The worktree guard refused the command, so I ran the direct `SCOPE` comparison above instead.
- **Not repeated:** the worker's run of all 31 packages' tests under the new scope.
- **Checkout:** clean after the mutations, and no mutate process is left running.

PASS