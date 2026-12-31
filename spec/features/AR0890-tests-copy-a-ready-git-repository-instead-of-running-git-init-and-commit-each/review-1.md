# AR0890 - Review 1

- Job: 2026-12-31-review-474ddd6d
- Branch: arthur/2026-12-30-worker-b6a7dbae
- Commit reviewed: e71dbdc49bd1bdfeaf030c50168eb9dcb79c9e84
- Verdict: PASS

## Final message

No finding blocks the merge.

- **Done means:** all are met. One helper makes the template once per process, and a test shows that two copies share no state.
- **Remaining `git init` calls:** those left in tests are bare repositories, special configs, the kit's own identity test, or repositories planted as part of a test.
- **Tests:** none was removed. There are 2574 `test(` lines at the base and 2578 at the tip, with 116 `skip:` lines at both.
- **Budget raise:** 500 to 550 for `core/testing` is recorded in the ticket's Decisions.
- **Merge commit:** it keeps both sides.

## Notes

- (risk) packages/core/test/testing.test.ts:400: The signing half of the `gitRepository` test proves nothing inside a job. With `"-c", "commit.gpgsign=false"` removed from `packages/core/src/test-env.ts:46`, all 28 tests of the file still pass here. A job's sandbox exports `GIT_CONFIG_COUNT` entries that turn signing off (`job-sandbox.ts:162`), and they override the test's own config file. From reading the code, a run without those entries, as in CI, should catch it; I did not run that. `merge-main.test.ts:75` and `commit-board.test.ts:305` set `GIT_CONFIG_COUNT` to `"0"` for this reason, and this test should too.
- (minor) packages/core/test/fake-machine.ts:69: `remoteJob` drops the command's exit code. Its comment says "A refusal rejects", but an unknown step, a relative home or a refusal inside a job returns 2 or 1 and does not reject. No current caller depends on this.
- (minor) packages/marketing-meta/test/meta-ads-stats.test.ts:55: The sign-ups command here still starts `node scripts/signups.cjs`, while the two sibling ads test files moved to a shell script.

## Checks

All on e71dbdc4:

- **`npm run check && npm test`:** the check passed. 2634 tests, 2568 passed, 0 failed, 66 skipped, which matches the worker's counts. The skipped tests need a systemd user manager or Unix sockets, so the edits inside them are only type-checked and read here too.
- **`npm run mutate`:** 32 mutants, 32 caught, 0 survived. It took three calls, as the first two were cut by time.
- **Mutations by hand:** 11 tried, 10 caught, each restored; the tree is clean.
  - Caught in `gitRepository`:
    - the template key without `setup`
    - the template key without `files`
    - no identity
    - the template kept before it is made
    - the template never kept
    - a shared `.git` instead of a copy
    - no initial branch
  - Caught in the fake npm: a missing script not refused, and lines not joined.
  - Caught in `remote-job prune`: a job in a run not refused.
  - Survived: the signing option, in the first note.
- **Diff:** I read all 123 changed files. The assertions rewritten for in-process `remote-job` calls check the same values. The exit code and stderr prefix of a refusal are still held through the real CLI in `job-machine.test.ts:226-230`.
- **Not reproduced:** the worker's CPU, wall time and process counts. They were measured before the merge with main, as its final message says.
- **Not run:** a direct shell comparison of Git signing with and without the sandbox's config, because the job's guard refused the command.

PASS