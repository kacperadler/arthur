# AR0758 - Review 1

- Job: 2026-12-06-review-1a3658d3
- Branch: arthur/2026-12-06-worker-b1af99c5
- Commit reviewed: 0de6034089ce72008b9f40cde69d9ad7c977e512
- Verdict: PASS

## Final message

PASS

No findings that block the merge. The branch does what AR0758 asks.

1. **A job without a memory cap now gets `OOMPolicy=continue` on systemd 253 or later.** `packages/core/src/job-scope.ts:133-134` checks the systemd version for every job and adds `OOMPolicy=continue` from 253 on, so a kill in a capless scope no longer stops that scope. A job with its own cap keeps `MemoryMax`/`MemorySwapMax=0`, and gets `OOMPolicy=continue` as before. So does a job capped only by its ticket. Below 253, nothing changes. The six "the scope's properties" rows in `scope.test.ts` check everything `systemd-run` gets before `--`. They cover a capless job on 253, on 252 and with no version, a memory-capped job on 253 and on 252, and a ticket-capped job on 255. The coordinator ran the real-manager test (capless kill at the shared slice's cap ends `limit: memory`) on systemd 255: 31 of 31 pass, none skipped. I did not run it; this host has no user manager.
2. **Version check and fallback.** The regex `^systemd (\d+)` reads the first line of `systemctl --version`. A missing `systemctl` or unreadable output gives version 0, which is below 253, so no `OOMPolicy`. That is the safe default, and the row "systemctl names no version" covers it.
3. **The four mutate survivors don't change behaviour; accepted.**
   - `job-scope.ts:62` (base call `ownLimits(cpu, memory, featureMemory)`): the third argument is ignored by the two-parameter function. Only `tsc` catches it.
   - `job-scope.ts:126` (base hunk restored): with the new two-argument call, `ticketMemory` is `undefined`, so the base check `memory !== "" || ticketMemory !== ""` is always true. That matches the tip. This comes from reading the code; mutate confirmed it survives.
   - `job-scope.ts:133`, fallback `?? 0` changed to `?? -1` or `?? 1`: both stay below 253, same outcome.
4. **F1 (systemd 252 sends SIGKILL at the first kill) is a finding only.** The ticket's "before 253 the SIGTERM path stays as it is" holds: the branch leaves the below-253 path unchanged, and the 252 rows check that. The sentence in `spawn.md:108` "(an older systemd takes no `OOMPolicy` on a scope, and stops none)" comes from the base, not this branch. Whether it is wrong for 252 is an unproven reading of systemd's source, already recorded in F1. It doesn't make anything this branch wrote false. The new text at `spawn.md:111` and `stop.md:14` only describes 253 and later.

## Notes
- (minor) `packages/core/src/job-scope.ts:61`: `ownLimits` runs even when the job runs bare, because the `systemd-run` command is built either way. Since this branch, that means one wasted `systemctl --version` call per bare launch.

## Checks (all on `0de60340`)
- **`npm run mutate`:** three calls until no `not run (time)` was left. Final summary: `mutate: 22 mutants, 18 caught, 4 survived`. The survivors are the four above.
- **Hand mutations of the `OOMPolicy` condition**, each run against `scope.test.ts` with only the "scope's properties" rows, then restored with `git checkout -- packages/core/src/job-scope.ts`:
  - Back to `memory !== "" && systemd >= 253`: 2 of 6 fail (capless on 253, ticket-capped on 255).
  - `>= 253` changed to `> 253`: 2 fail (both 253 rows).
  - `>= 253` changed to `>= 252`: 2 fail (both 252 rows).
  - The line that adds `OOMPolicy=continue` removed: 3 fail.
  - The same rows unmutated: pass 6, fail 0.
- **`npm run check`:** exit 0, no `tsc` errors.
- **`npm test`:** tests 1989, pass 1924, fail 0, cancelled 0, skipped 65. `job-scope.ts` is not in the structure test's yellow list.
- **Cleanup:** `git status --short` is empty afterwards. `pgrep` shows no test wrapper left from this checkout; the wrappers still running are real Arthur jobs, this review's included.

PASS