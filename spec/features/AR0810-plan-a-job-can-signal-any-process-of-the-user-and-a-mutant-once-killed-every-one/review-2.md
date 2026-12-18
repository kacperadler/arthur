# AR0810 - Review 2

- Job: 2026-12-18-review-55a6a7e1
- Branch: arthur/2026-12-18-worker-95f406f5
- Commit reviewed: baca74483f36201b106d32019149f570384eb9aa
- Verdict: PASS

## Final message

The branch can merge. Review 1's one finding is fixed: the new test catches every cut-off mutant at `packages/core/src/job-sandbox.ts:32`. All four of your risks hold, with one correction on (3) below. I found no new findings. I ran single test files and hand mutations only; as you asked, I did not run `npm run mutate`, `npm test` or `npm run check`.

**(1) The test "the scope follows the kernel's Landlock ABI" catches the cut-off mutants.** I ran each one by hand on `job-sandbox.ts:32-33`, ran the AR0810 and Landlock tests in `sandbox.test.ts`, and restored the file after each. All of these fail it:
- `abi >= 5`, `abi > 6`, `abi >= 7`, `else -1`, `else 1`;
- `2` with no condition, `0`;
- attr size `8` and `16`;
- `handled_access_net` set to `1`, caught by the TCP-server test.

The `python3` shim cannot pass a script that never reads the ABI. Each of these fails the test:
- the read replaced by `abi = 8`;
- the read's flag changed to `2`;
- the real read kept, with `abi = 8` added after it.

**(2) The behaviour holds on this host (Landlock ABI 8).**
- At fake ABI 5 the sandbox sets up, and both a `kill -0` to an outside `sleep` and a datagram to an abstract socket bound outside get through.
- At fake ABI 6 the `kill -0` is refused.
- On the real kernel, a `kill -0` or `kill -TERM` to an outside process, or to `$PPID`, gives `Operation not permitted`, from both `sandboxed` and `stepSandbox`. The outside process stays alive until the test kills it, and the sandbox's own child still takes SIGTERM (`own child: 143`).

**(3) Only two of the three survivors change no behaviour.**
- `24→25` and `24→23` give the kernel the same ruleset, as review 1's note says.
- `scoped 2→3` does change behaviour. In a throwaway test through `sandboxed()` on this ABI 8 host, a datagram from inside the sandbox to an abstract socket bound outside gives `sent` at the tip and `refused` under the mutant. That is stricter, it is the abstract-socket scoping the plan leaves out, and review 1 already accepted it. So it is not a new note.

**(4) The doctor line `core signals: ok (Landlock ABI <n>)` is true.** It reads the ABI with the same syscall and flag as the sandbox's script, and gives `ok` exactly where the sandbox scopes signals (ABI 6 or later). Each of these mutations of `requirements.ts` fails `doctor.test.ts`:
- `>= 5` (1 test fails);
- `> 6` (1);
- `-I` dropped (1, the `ctypes.py` test);
- the probe's flag set to `2` (5);
- the no-sandbox guard removed (1);
- the no-sandbox guard inverted (7).

## Notes
None new. Review 1's notes and finding F1 in `findings.md` already cover what I saw.

## Checks (all on baca7448, single files)
- `node --import @arthur/core/testing --test packages/core/test/sandbox.test.ts`: 44 tests, 40 pass, 0 fail, 4 skipped. The 4 are older Unix-socket tests, skipped because this review runs in a job sandbox. All AR0810 tests ran.
- `packages/core/test/doctor.test.ts`: 19 pass, 0 fail.
- `packages/core/test/setup.test.ts`: 12 pass, 0 fail.
- `test/structure.test.ts`: 20 pass, 0 fail. `job-sandbox.ts` is at 217 lines, yellow; the worker's message gives the reason. The core budget of 7736 matches the ticket's Decision.
- Hand mutations: 15 on `job-sandbox.ts` and 6 on `requirements.ts`, all caught except `scoped 2→3`.
- Throwaway abstract-socket check: deleted afterwards. `git status` is clean after every restore.

PASS