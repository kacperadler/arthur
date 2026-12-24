# AR0861 - Review 1

- Job: 2026-12-24-review-270a0474
- Branch: arthur/2026-12-24-worker-82c55ef4
- Commit reviewed: c384eb29c3cdbe9111fe05bdcd2255e7d4f15452
- Verdict: PASS

## Final message

No blocking findings. The branch does what AR0861 asks, meets every Done means point I checked, and its claims reproduce.

- **The wait:** `machine-sync.test.ts:43` asks for the file itself with `until`, so a `copying` written before the wait still counts. The mocked 19,999 ms and 1 ms ticks still show the event loop free during the copy.
- **Same wait elsewhere:** the two in `job-machine.test.ts` and the one in `scope.test.ts` are changed. No `watch` of `node:fs/promises` is left in any package's code or tests. The `node:fs` `watch` in `wrapper.test.ts:83` is a different, callback form.
- **`packages/core/src/until.ts`:** this is outside the ticket's In list, but not named in Out, and the final message gives the reason. `scope.test.ts` mocks `Date`, so the old deadline could never pass there. The new test in `testing.test.ts` covers it, and `docs/plugin-api.md` is updated.

## Notes

- (minor) packages/core/test/machine-sync.test.ts:42: a failed run prints a second error. When an assertion fails before `await swept`, the sweep rejects after the test ended, so Node also prints `Unexpected end of JSON input` as asynchronous activity. The real failure is still named and the file ends.

## Checks

All ran on `c384eb29`. Throwaway edits were restored, and `git status --short` was empty at the end.

- **`npm run check && npm test`:** `tsc` reported no errors. 2412 tests: 2346 passed, 0 failed, 66 skipped. The skips printed were for no systemd user manager or no Unix sockets in this sandbox.
- **`npm run mutate`:** the first call gave 4 caught, 0 survived and 4 not run (time). The second finished with 8 mutants, 8 caught, 0 survived.

By hand, each run limited to the tests it concerns:

| Case | Result |
|---|---|
| New wait, file forced to exist before the wait, all four changed waits | 4 passed, 0 failed, exit 0 in 2 s (the worker ran this only for machine-sync) |
| Old `watch` wait, `copying` already written | failed with `Unexpected end of JSON input` at `machine-sync.ts:60:31`, then hung until `timeout 60` killed it, exit 124 |
| New wait, forced failure during the copy | failed and the file ended in 0.9 s, exit 1 |
| New wait, `copying` never written | `waited 20 s for the copy there`, file ended in 20.9 s, exit 1 |
| `until.ts` put back on `Date.now()` | the new `until` test failed with `Missing expected rejection` |

After these runs, no process from this checkout was left. The only matches in the process list belonged to another review's worktree.

PASS