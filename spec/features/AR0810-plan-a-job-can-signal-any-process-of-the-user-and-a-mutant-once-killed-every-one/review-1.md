# AR0810 - Review 1

- Job: 2026-12-18-review-38cd2e6f
- Branch: arthur/2026-12-18-worker-95f406f5
- Commit reviewed: 47537eca3e141260c902bc34b5ebfe1c56e38620
- Verdict: FAIL

## Final message

I'm failing this branch. Risks (1), (3) and (4) hold on this host (Landlock ABI 8). Risk (2) is not covered by any test: the `abi >= 6` cut-off has five mutants that survive, and this host can catch them.

## Findings

1. **`packages/core/src/job-sandbox.ts:32`: the ABI cut-off that keeps older kernels working has no test.** Plan option (a), and your risk (2), depend on this line: below ABI 6 the ruleset must ask for no scope, or every job there fails at its start with `failed: no sandbox`. Five of the worker's survivors move that cut-off, and nothing catches them:
   - `abi >= 5`: an ABI 5 kernel gets a scope it does not know and refuses the ruleset.
   - `abi > 6` and `abi >= 7`: an ABI 6 kernel runs unscoped, though the docs promise scoping from Linux 6.12.
   - `else -1`: the kernel refuses the ruleset below ABI 6.
   - `else 1`: below ABI 6 the ruleset gets the abstract-socket bit, which those kernels refuse.

   The worker says these differ only on an ABI 5 or 6 kernel, which this host cannot test. They can be tested here: the doctor test (`packages/core/test/doctor.test.ts:191`) already puts a fake `python3` on PATH, and the sandbox can be made to see a fake ABI the same way. I checked this with a throwaway shim. It wraps the real `python3` and makes the script read `abi = $FAKE_ABI`; the sandbox is started through `sandboxed()`, and an outside `sleep` gets `kill -0`.
   - Tip, fake ABI 5: exit 0, `signalled`, so the job starts and is not scoped, as option (a) says.
   - Tip, fake ABI 6: `sh: 1: kill: Operation not permitted`.
   - `abi >= 5` mutant: with `sandbox.test.ts` and `doctor.test.ts` run, 58 pass and 0 fail, so it survives. With the shim at fake ABI 5 it gives `Operation not permitted`, so a test at fake ABI 5 (sandbox sets up, signal goes through) and fake ABI 6 (refused) catches it.
   - `abi > 6` and `>= 7` are caught by the fake ABI 6 row, `else -1` by the set-up check at fake ABI 5.

   The review criteria fail a branch when a mutation of a key behavior that moves a limit by one is not caught.

## Notes
- (minor) `packages/core/src/job-sandbox.ts:33`: the `24→25` and `24→23` survivors are equivalent. 25 only adds the trailing zero of `create_string_buffer`, which the kernel's tail check accepts. 23 drops the top byte of `scoped`, and the kernel zero-fills a short attr; with 2 in the low byte that is the same ruleset on little-endian. The seccomp map covers only x86_64 and aarch64, so no big-endian host can start a sandbox. Not a missing test.
- (minor) `packages/core/src/job-sandbox.ts:32`: the `scoped 2→3` survivor only adds abstract Unix socket scoping. That makes the sandbox stricter, and the approved plan left it out ("not asked for"). A test pinning its absence would decide something nobody asked for, so this is acceptable.
- (minor) `packages/core/src/requirements.ts:125`: the probe runs `noSandbox` a second time, after the `core sandbox` line already did. It costs one extra `python3` start per `arthur doctor`; the result is correct.
- (minor) `CHANGELOG.md`: the plan lists it, but the worker left it alone. The worker's reason holds: the file's header says `arthur changelog` writes it at merge and overwrites hand edits.

## Checks I ran (all on 47537eca, single test files only, as you asked)
- `uname -r`: `7.0.0-44-generic`.
- `node --import @arthur/core/testing --test packages/core/test/sandbox.test.ts packages/core/test/doctor.test.ts packages/core/test/setup.test.ts`:
  - 74 tests, 70 pass, 0 fail, 4 skipped.
  - The 4 skipped are older Unix-socket tests, which skip because this review itself runs in a job sandbox.
  - Every new AR0810 test ran and passed: the signal refusal, the TCP server, the set-up check, the doctor line at ABI 5/6/8 and the `ctypes.py` probe.
- **Risk (4), the new tests against main's code:** I restored `job-sandbox.ts` and `requirements.ts` from 84ddec0 and ran `sandbox.test.ts` and `doctor.test.ts`. 50 pass, 8 fail, among them the signal-refusal test, both new doctor tests and the CLI doctor tests. I then put both files back with `git checkout HEAD --`; the checkout is clean.
- **Fake-ABI shim through `sandboxed()`:** ABI 5 lets the signal through, ABI 6 refuses it. Under the `abi >= 5` mutant, ABI 5 refuses it, while the branch's tests still pass (58 pass, 0 fail). Restored afterwards; the checkout is clean.
- `node --import @arthur/core/testing --test test/structure.test.ts`: 20 pass, 0 fail. `job-sandbox.ts` is at 217 lines, yellow; the worker's final message gives the reason.
- Following your instruction, I did not run `npm run check`, `npm test` or `npm run mutate`. I judged the 8 survivors from the worker's list and the hand mutation above.

FAIL