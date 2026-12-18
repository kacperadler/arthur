# AR0821 - Review 1

- Job: 2026-12-18-review-0edb81fa
- Branch: arthur/2026-12-18-worker-c33ab9d6
- Commit reviewed: 7af4ba76c28cd714b05449b8c73e3bbc4c7dcf34
- Verdict: PASS

## Final message

I found nothing in the range that blocks the merge. Each of your six risks holds on this host (Landlock ABI 8), through the exit-125 refusal does not cover every way the scope script can fail (see the first note). As you asked, I ran single test files only, never `npm run mutate` or the full suite.

1. **Outside signal refused:** a mutant's test that signals a process outside its run gets `kill: Operation not permitted`, both mutants count as caught, and that process keeps running. Run against the base's `test/mutate.ts`, this test fails.
2. **Below ABI 6 the run is unscoped:** with the fake `python3` saying ABI 5, the run starts without a scope and kills the outside process; saying ABI 6, the signal is refused. Changing `abi >= 6` to `abi >= 7` fails this test.
3. **Exit 125:** only the script's own `sys.exit(125)` gives that code, and only after the ABI read returned 6 or more and then `prctl` or `landlock_restrict_self` failed, so it cannot fire on a working ABI 6+ host. A run whose tests just fail exits 1 from `node --test`, not 125. On 125, mutate stops with exit 2, writes the file back and leaves no `arthur-mutate-` folder; the test checks all three.
4. **`stopGroup`, `stopLeft` and `clear` still reach the run:** the script replaces itself with node (`os.execv`), so the spawned pid stays the group leader. The test whose test does `process.kill(process.ppid, "SIGKILL")` still passes, which also shows the run ends by a signal rather than python's exit code. mutate is outside the run's domain, so its own signals still reach in.
5. **`python3 -I`:** with `-I` removed, the test holding a root `ctypes.py` fails.
6. **New tests on main:** with the base's `test/mutate.ts` and the branch's tests, all 3 new tests fail and the other 14 pass.

I checked the scope bytes against the core's job sandbox (`packages/core/src/job-sandbox.ts:32`): bit `1 << 1` is the signal scope, laid out the same way. No doc, README or roadmap line describes how mutate starts its runs, so nothing is left stale. There is no `findings.md` for this ticket on the branch.

## Notes
- (bug) test/mutate.ts:24-37: any failure of the scope script other than the exit-125 path still counts every mutant as caught. I replaced `import ctypes` with a module that does not exist, and the first new test's run printed `mutate: 2 mutants, 2 caught, 0 survived` with exit 0, without running a single test. So the comment's "a run never goes on unscoped nor counts as caught" is only half true. On Linux, a `python3` without `ctypes` would make mutate report no survivors without saying anything. A job's sandboxed host always has `ctypes`, since the core's sandbox needs it, so only unsandboxed runs are at risk. A `try`/`except` around everything up to `os.execv` that exits 125 would close this.
- (minor) test/mutate.ts:285: the refusal tells you to run mutate "where arthur doctor says core signals: ok", but doctor only reads the ABI (`requirements.ts:126-127`). The refusal can only happen on a host with ABI 6 or more, where doctor already says ok, so the pointer does not help.
- (minor) test/mutate.ts:276: if `python3` is missing on Linux, spawn fails with ENOENT and mutate crashes with exit 1. That is loud, but exit 1 also means "a survivor". This is my reading of the code; I did not run it.
- (risk) test/mutate.ts:24: the new domain scopes signals only, as the ticket asks. A mutant can still reach other processes through path Unix sockets (tmux, the systemd user bus).

## Checks (on 7af4ba76)
- `node --import @arthur/core/testing --test test/mutate.test.ts`: 17 tests, 17 passed, 0 failed, 0 skipped.
- Same file against the base's `test/mutate.ts`: 14 passed, 3 failed (the 3 new tests).
- Hand mutations, each run on that file's matching tests, each failed at least one test, each restored with `git checkout -- test/mutate.ts`:
  - `-I` dropped: 2 tests failed.
  - `abi >= 6` changed to `abi >= 7`: the ABI test failed.
  - Scope bit `1 << 1` changed to `1 << 0`: all 3 new tests failed.
  - The `code === 125` refusal line removed: the refusal test failed.
  - `sys.exit(125)` changed to `sys.exit(1)`: the refusal test failed.
- Probe with an `import` that cannot load (first note): the run asserting `0 survived` with exit 0 passed and `signal.log` was missing, which confirms the note.
- `npm run check`: `tsc` printed no errors.
- At your request I did not run `npm test` or `npm run mutate`. The worktree is clean after the restores.

PASS