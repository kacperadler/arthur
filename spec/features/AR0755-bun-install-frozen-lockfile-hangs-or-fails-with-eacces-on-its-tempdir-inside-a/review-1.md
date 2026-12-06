# AR0755 - Review 1

- Job: 2026-12-06-review-34763696
- Branch: arthur/2026-12-06-worker-4ea03422
- Commit reviewed: b638e01156b25c54df2c7577818444a45cc28496
- Verdict: PASS

## Final message

PASS

The branch fixes the EACCES half of AR0755 and I found no blocking problem in the range `60788c55..b638e011`.

## Findings (none block the merge)

- **The fix works.** `packages/core/src/job-sandbox.ts:159` adds `agentCaches(folder)`, which sets `npm_config_cache` and `BUN_INSTALL_CACHE_DIR` to the job record's `cache/npm` and `cache/bun`. `cached` now builds from it: the five variables and Git's signing-off entries come out in the same order as before. The agent's environment at `wrapper.ts:134` puts `agentCaches` after `...process.env`, so the record's cache replaces whatever Arthur's environment names. `writable()` is unchanged, so the home folder and the shared `~/.bun/install/cache` stay unwritable (Done means 3).
- **The three `wrapper.ts` lines are the least change the fix needs.** The agent's environment is built only at `wrapper.ts:134`; `job-sandbox.ts` cannot change it. The only fix there would be adding the shared cache to `writable()`, which Done means 3 forbids. The three lines are the changed import, the updated comment and the env line. A bare `BUN_INSTALL_CACHE_DIR` on the wrapper line would also work. Using `agentCaches` keeps the agent's and the install's caches defined once, in the file the Scope names. The worker's final message gives this reason.
- **Done means 1, agent half: met.** F1 names the refused path (`~/.bun/install/cache`), the `renameat`/`mkdirat` EACCES from `strace` and Bun's output. My run of the new test against main's `packages/core/src` reproduces the same output: `error: bun is unable to write files to tempdir: EACCES\nexit 1`.
- **Done means 1, install half: the evidence reads as honest, and it is carried as F2 as the Scope asks.**
  - F2 says the hang did not reproduce. It gives what was run, with timings, what was not tried, and marks its explanation (a cold cache and slow downloads) as an inference.
  - It also corrects the ticket: a job's install runs in `sandboxed(writable)` with `cached`, while `stepSandbox` is for merge steps.
  - My runs back the part I can check: the install step exits 0 in the new test.
- **Done means 2: met.** On the branch the new test passes. With `packages/core/src` reverted to main it fails, and so does the extended `npm ci` test (`bun's cache is the record's...`). With bun off the PATH it skips with `# bun is not on the PATH`. The 20 s `timeout` and the 60 s deadline set the time limit.
- **Core line budget: confirmed at 7682 of 7682.** I counted with the structure test's rule (160-character width, test kit excluded): 7682 on the tip, 7681 on the base, against `core: 7682` in `test/structure.test.ts:16`. No budget was raised, and the structure test passes. `job-sandbox.ts` (216 lines) and `wrapper.ts` (219) were already yellow on main; this branch adds no new yellow or red file.

## Notes

- (risk) packages/core/src/wrapper.ts:126: the install-step hang is still unexplained. F2 already covers it and asks for its own ticket; nothing new to add.
- (minor) packages/core/src/job-sandbox.ts:159: the name `agentCaches` undersells it. `cached` uses it for the install too, so it reads as agent-only.

## Checks (all on b638e011)

- `npm run check`: tsc clean.
- `npm test`: 1986 tests, 1921 pass, 0 fail, 0 cancelled, 65 skipped. The structure test reports `job-sandbox.ts: 216 lines, yellow` and `wrapper.ts: 219 lines, yellow`.
- `npm run mutate`: 10 mutants, 10 caught, 0 survived.
- The bun tests and the `refs/replace` test in `sandbox.test.ts` on the branch: 3 pass.
- The same bun tests with `packages/core/src` checked out from 60788c55: both fail as described above; source restored afterwards.
- With bun off the PATH (`PATH` set to node's folder, `/usr/bin` and `/bin`): the `npm ci` test passes, the bun test skips with its reason.
- Hand mutation, `...agentCaches(...)` moved before `...process.env` in `wrapper.ts:134`: both bun tests fail; restored with `git checkout`.
- Core line count with the structure test's rule: 7682 on the tip, 7681 on the base.

PASS