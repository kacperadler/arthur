# AR0830 - Review 1

- Job: 2026-12-29-review-885ef3c8
- Branch: arthur/2026-12-29-worker-b4319458
- Commit reviewed: 0bd02cd57cc09edb424f838114d6a2910d0e6a35
- Verdict: PASS

## Final message

No finding blocks the merge. The branch does what the ticket and the approved plan ask:
- **Copy:** `packages/core/src/job-cache.ts` copies only what the lockfile names, inside the job's sandbox. It makes real copies or reflinks, never hardlinks, and renames each package into place once it is whole.
- **Cleaning:** `packages/core/src/wrapper.ts:193` removes the cache only when the run ends as `ended`.
- **Files and budget:** the files match the plan. The core budget of 7800 is in the ticket's Decisions, and the final message gives the reason `wrapper.ts` is at 220 lines.
- **Docs:** I found no stale line about the old cold cache. The one remaining hit, in `merge.md`, is about merges and still true.

## Notes

- (minor) packages/core/src/job-cache.ts:19: one odd entry in the shared Bun cache stops the whole copy. A plain file whose name starts with `@` throws `ENOTDIR`, and nothing is copied, npm's packages included. The install then downloads as it did before. This server's cache has no such file.
- (minor) packages/core/src/job-cache.ts:41: a wanted package folder that is itself a symlink is skipped by `copy`, so the `renameSync` in `take` throws `ENOENT` and the packages after it are not copied. This server's package folders are real ones.
- (minor) packages/core/src/job-install.ts:23: the copy's failure line goes to the install's stdout. If the copy fails and the install then fails without printing anything, the job's reason quotes the copy's line as the cause (from reading the code, not run).
- (minor) packages/core/src/job-cache.ts:9: an npm cache folder set only in `~/.npmrc` (`cache=`) is not found, and such a job downloads as before. The plan names only the variable and `~/.npm`.

## Checks

All ran on `0bd02cd57cc09edb424f838114d6a2910d0e6a35`; the checkout is clean at the end.

- **`npm run check && npm test`:** the type check passed. 2575 tests: 2509 passed, 0 failed, 66 skipped. The skips printed come from this job's sandbox (no systemd user manager, no Unix sockets).
- **`npm run mutate`:** 65 mutants, 65 caught, 0 survived, which matches the worker's result. My first call (10 caught) overlapped the time `~/.gitconfig` was unreadable, when a git failure could pass for a caught mutant. I deleted its saved progress and started again from the first mutant. The count is from the two calls after the repair.
- **The ticket's tests alone (`--test-name-pattern='AR0830'`):** 8 passed, 0 skipped. They include the real `npm ci` and the real `bun install --frozen-lockfile` with the registry refused.
- **`test/structure.test.ts` alone:** 21 passed. `wrapper.ts` is at 220 lines, yellow.
- **Probe of `fill` by hand:** 300 packages from this server's real Bun cache were all copied, in 10.3 s. The same script showed the first two notes.
- **Not repeated:** the worker's cold-install timings (235 s and 230 s) and its two full jobs on made-up projects.

PASS