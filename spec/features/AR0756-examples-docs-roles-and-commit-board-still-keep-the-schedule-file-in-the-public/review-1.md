# AR0756 - Review 1

- Job: 2026-12-30-review-a043d207
- Branch: arthur/2026-12-30-worker-3aaf5217
- Commit reviewed: 8d86560301f57f94a4ab5e88a8fb0f91d2aaf80a
- Verdict: PASS

## Final message

No findings block the merge. The branch does what the ticket's Done means asks:
- **Schedule path:** the example config, both schedule doc pages and the `schedule add` refusal name `.arthur/schedule.json`.
- **`commit-board`:** it leaves `spec/schedule.json` alone. Its doc page and both role lines list the paths without it.
- **Leftover mentions:** outside `spec/features`, the old path is only in `spec/decisions.jsonl`, past reports, this ticket's title in `spec/build.json`, and `commit-board.test.ts`, which needs it for the required test.
- **Two additions beyond the ticket, both with a reason in the final message:** `CHANGELOG.md` in the role lines is correct, since `BOARD` already held it. The doc paragraph on listing inside a job agrees with `entry-file.ts` and with "The sandbox" in `spawn.md`.

## Notes

- (minor) packages/delivery/test/commit-board.test.ts:80: a staged `spec/schedule.json` has no committed test. The test only leaves that file changed and unstaged; other staged files cover the same path. A throwaway edit showed it stays staged and out of the commit.
- (minor) the worker's final message: two search counts are off by one on this commit. `spec/schedule.json` gives 46 hits, not 47, and `schedule file` gives 14, not 13. The other four match, and I found no stale line behind the difference.

## Checks, all on 8d865603

- **`npm run check && npm test`:** `tsc` reported no errors. Of 2580 tests, 2514 passed, 0 failed and 66 were skipped. The printed skip reasons are no systemd user manager, or Unix sockets refused in this sandbox.
- **`npm run mutate`:** 4 mutants, 4 caught, 0 survived. The worker's run reported the same.
- **By hand, `"spec/schedule.json"` put back in `BOARD`:** `commit-board.test.ts` had 13 pass and 1 fail (15 files committed, 14 expected). So the new test fails on main's behavior.
- **By hand, the old path put back in the refusal in `schedule-command.ts`:** `registered.test.ts` had 12 pass and 1 fail, on the refusal's text.
- **By hand, `spec/schedule.json` staged in the `commit-board` test:** 13 passed and 1 failed. The commit still held 14 files. The failure was the test's list of files left staged, which my edit had not extended; its actual value showed `spec/schedule.json` still staged.
- **Restored:** I undid every hand edit with `git checkout --`, and `git status --short` is empty.
- **Not run:** the real `arthur schedule add` and `arthur commit-board` in a temporary repository. The worktree guard refused my script before anything ran, and I did not work around it. The worker's CLI results are therefore not reproduced here; my evidence for both commands is the package tests above.

PASS