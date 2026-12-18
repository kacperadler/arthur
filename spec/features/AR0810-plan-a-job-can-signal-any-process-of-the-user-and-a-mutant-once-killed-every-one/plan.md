# AR0810 - Plan

- Job: 2026-12-18-plan-a1397c12
- Planned at: c30f131391bdd8838a0cd3424c1b36cce5b53659

## Approach
The plan picks Landlock signal scoping. A process that runs in a job's sandbox could then signal only processes inside that same sandbox. That covers the job's agent, its install and each check `arthur merge` runs on main, because all three start through the same `SCRIPT` in `packages/core/src/job-sandbox.ts`. The daemon, the coordinator, the user's systemd manager and other jobs would be out of its reach.

The kernel on this host is too old for it. The owner installs a newer one first, and nothing in the build can be tested before that.

Comparison (probed in this job, kernel 6.8.0-151, systemd 255, util-linux 2.39.3, Landlock ABI 4):

| | Pid namespace with an AppArmor profile the owner installs | Landlock signal scoping (picked) | systemd-level boundary |
|---|---|---|---|
| What it stops | `kill`, `kill(-1)` and `pidfd_send_signal` to any pid outside the namespace. With the profile, a uid map and its own `/proc` are possible too | `kill`, `tgkill` and `pidfd_send_signal` to any process outside the job's Landlock domain [INFERENCE: upstream Landlock docs, ABI 6; not runnable on this host]. ptrace is already limited the same way since ABI 1 | systemd 255 has no pid isolation for a scope. `PrivatePIDs=` needs systemd 257 [INFERENCE]. The real boundary would be a separate Unix uid for jobs, which blocks `kill` with EPERM |
| What the owner installs | `/etc/apparmor.d/arthur-userns`: `profile arthur-userns <helper> flags=(unconfined) { userns, }` on a root-owned helper, then `apparmor_parser -r` | `sudo apt install linux-generic-hwe-24.04` (candidate `7.0.0-44.44~24.04.1` here), then a reboot, on this host and on each Linux machine | A system user `arthur-job`, a polkit rule or sudoers line so Arthur's user can run `systemd-run --uid=arthur-job`, and ACLs or a shared group on worktrees, records, Git objects and `~/.omp` |
| What it costs a job | The script must fork a pid 1 that reaps processes and passes signals on, and mount `/proc` before Landlock, because Landlock forbids `mount`. The profile also gives back the userns kernel attack surface the sysctl closes, to every process that runs the helper, job code included | Nothing changes inside the job. A `kill -0` to an outside pid answers EPERM, which `lock.ts:157-160`, `test-env.ts:35-39`, `merge-recovery.ts:72-77`, `cleanup.ts:71-76` and `session/src/request.ts:46-51` already read as "alive". The agent can no longer signal what the install left running (the wrapper's `endScope` still kills it) | Every file a job writes has another owner, so the umask 077 rule breaks. omp needs a login per uid. A polkit rule broad enough is close to root. All jobs share one uid, so jobs can still kill each other unless each gets its own user |
| Where mutate's test runs fit | Inside the job's namespace. One namespace per run is possible, but `process.kill(process.ppid, "SIGKILL")` (the test at `test/mutate.test.ts:261`) cannot kill pid 1 from inside | Inside the job's domain. Ticket 2 gives each run a domain nested inside that, so a mutant reaches only its own run, while `stopGroup` and `stopLeft` in mutate still reach it | Same uid as the job, so not contained from the job's own processes |

Found while planning: the pid namespace already works in a job today, with nothing installed. `unshare -Upf sh -c 'echo $$; kill -TERM <outer pid>'` prints `1` and `kill: No such process`, the outer process keeps running, and the namespace id differs (`pid:[4026531836]` outside, `pid:[4026532358]` inside). The ticket's `unshare -Upfr --mount-proc` fails only because of `-r` (uid map) and `--mount-proc`: Landlock refuses writes under `/proc` (`/proc/self/oom_score_adj` gives EACCES here) and any `mount`.

I do not pick it:
- Without its own `/proc`, every pid that `/proc`, `ps`, `lsof` or `pgrep` shows is the host's, not the namespace's. The kit's exit sweep (`packages/core/src/testing.ts:34`) and `stopLeft` would then kill the wrong pid numbers or none.
- Every lock holder outside the job would look dead (ESRCH).
- It relies on Ubuntu letting a pid namespace be made in the same call as a restricted userns [INFERENCE: why it works is not confirmed], which a kernel update could close.

The build, in tickets:
1. **The owner, before ticket 1:** install the HWE kernel and reboot this host and each Linux machine. Rollback is the 6.8 entry in GRUB. Note: 6.8.0-155 is already installed but not booted.
2. **Ticket 1 (core):**
   - `SCRIPT` passes the 24-byte ruleset attr (`handled_access_fs`, `handled_access_net` 0, `scoped`), with `scoped = 2` (`LANDLOCK_SCOPE_SIGNAL`) when `abi >= 6`. This replaces the two lines that build an 8-byte `handled`, so it adds no line.
   - A new `arthur doctor` line, `core signals`, not critical: it says whether the kernel scopes signals.
   - Docs and the changelog.
   - What a job does on a kernel below ABI 6 waits on the open question. The plan writes option (a) until the owner answers.
3. **Ticket 2 (`test/mutate.ts`):** `passes` starts each test run through a short `python3 -I -c` script. On ABI 6 or later it sets `no_new_privs` and a ruleset that only scopes signals, then execs `node --test`. It copies the few ctypes lines of `SCRIPT`, because mutate cannot import a core file by path. Below ABI 6 the run starts as today.

Left alone:
- The write and read rules, seccomp, `endScope`, `stopLeft`'s line-safety and `bash-refusal.ts`'s `pkill`/`killall` refusal.
- AR0742 F2 (the fork race): Landlock does not close it, so it stays deferred, and the SIGSTOP pass stays its own fix.
- Abstract Unix socket scoping (scope bit 0): not asked for.
- AR0742 F3: neither ticket changes `lineMutants`. With ticket 2, a hand edit that widens `stopLeft` reaches only the run's own processes.

## Not available directly
- Landlock signal scoping needs Landlock ABI 6 (Linux 6.12). This host runs 6.8.0-151 with ABI 4 (probed with `landlock_create_ruleset(NULL, 0, 1)` = `4`). `apt-cache policy` shows `linux-generic-hwe-24.04` at `7.0.0-44.44~24.04.1`, not installed.
  - Option 1: the owner installs the HWE kernel and reboots each Linux machine - cost: one apt install and one reboot per machine, and every running job ends at the reboot; risk: a new kernel series (DKMS modules; `/etc/apparmor.d` lists `nvidia_modprobe`), rolled back from GRUB.
  - Option 2: a pid namespace without a profile (works today) - cost: a pid 1 in the script, plus host pids in `/proc` breaking `ps`, `lsof`, the kit's sweep, `stopLeft` and lock liveness checks inside every job; risk: rests on a userns behaviour Ubuntu may close.
  - Option 3: a pid namespace plus the AppArmor profile, with its own `/proc` - cost: an owner-installed profile and root-owned helper, and the script forks and mounts before Landlock; risk: gives back the userns kernel attack surface to job code that runs the helper.
  - Recommendation: Option 1.

## Files
- `packages/core/src/job-sandbox.ts` (ticket 1): the ruleset attr in `SCRIPT` becomes `struct.pack("=QQQ", <fs rights>, 0, 2 if abi >= 6 else 0)` and is passed with size 24. The header comment (lines 11-18) names the signal scope. The file is at 216 lines (yellow); the change must stay at 220 or below.
- `packages/core/src/requirements.ts` (ticket 1): a `signals` requirement that probes the Landlock ABI with `python3 -I -c`.
  - Below 6: `missing: Landlock ABI <n> has no signal scoping (Linux 6.12), so a job's process can signal every process of <user>`.
  - Fix text: `on Ubuntu 24.04: sudo apt install linux-generic-hwe-24.04, then reboot`.
  - Without Landlock it says nothing beyond `core sandbox`.
- `packages/core/test/sandbox.test.ts` (ticket 1), skipped below ABI 6:
  - in a job's sandbox, `kill -0` and `kill -TERM` of a process the test started outside both fail with `Operation not permitted`, and that process keeps running;
  - `kill` of the sandboxed command's own child works;
  - a step from `stepSandbox` is held the same way.
- `packages/core/test/doctor.test.ts` (ticket 1): `CORE` (line 71) gains the `core signals` line as this host answers it, plus a test of the below-ABI-6 miss using a fake `python3`, as the existing shim tests do.
- `test/structure.test.ts` (ticket 1): core is at 7721 of 7721 lines, so the doctor line needs a budget raise of about 10, shown in the merge's outcome.md.
- `packages/core/docs/commands/spawn.md` "The sandbox", `packages/core/docs/commands/doctor.md` (new `core signals` line), `docs/deploy.md` "Threat model" and `docs/setup.md` (kernel step), `CHANGELOG.md` (ticket 1).
- `test/mutate.ts` (ticket 2): `passes` spawns the run through the scope script. Its `detached` process group, `stopGroup` and `clear` stay as they are. The comments at the file's top and at `stopLeft` say the nested domain bounds a mutant.
- `test/mutate.test.ts` (ticket 2), skipped below ABI 6: a mutant's test that signals a process outside the run fails with `Operation not permitted` and counts as caught, and that process keeps running. The existing test at line 261 (`process.kill(process.ppid, "SIGKILL")`) still passes.

## Risks
- **A kernel without `scoped`, or without the net field.** A 24-byte attr could be refused there. Kernels accept a longer attr whose unknown tail is zero [INFERENCE: kernel `copy_min_struct_from_user`]. With `scoped` 0 this host's 6.8 takes exactly that path, so the existing sandbox tests prove it here.
- **Tests skipped on this host.** The new tests skip below ABI 6, so a review here would see them skipped. Ticket 1 starts only after the reboot, and the worker's own checks run the tests.
- **Code in a job that signals outside its domain.** Arthur's liveness checks read EPERM as alive (files above). Catch-all checks in tests (`job-control.test.ts:61-65`, `wrapper.test.ts:54-58`, `limits.test.ts:78-82`) only check processes the same test started, which share its domain.
- **The install's leftovers.** The agent can no longer signal a process the install left running. The wrapper's stop and `endScope` run outside the sandbox and still kill it.
- **The reboot ends every running job.** The owner picks the moment.
- **Other machines.** A machine still below 6.12 runs jobs unscoped; under (a) its doctor says so. macOS has no Landlock, so its jobs already run only with `core.jobs.unsandboxed`.
- **Core line budget.** The core is at its budget; the raise is stated, not hidden in longer lines.

## How to test
- Done means: "compares the three: what each stops, what the owner installs and where, what it costs a job, where mutate's test runs fit." Covered by the table in Approach. The pid namespace column rests on the `unshare -Upf` probe I ran in this job; the Landlock column on upstream docs, marked [INFERENCE]; the systemd column on `systemctl --version` (255).
- Done means: "picks one and splits the build into tickets." Landlock signal scoping, split into the owner's kernel step, ticket 1 (core) and ticket 2 (mutate).
- Ticket 1, after the reboot:
  - `arthur doctor` prints `core signals: ok`;
  - `node --test packages/core/test/sandbox.test.ts packages/core/test/doctor.test.ts` passes with the new tests not skipped;
  - by hand: in a job, `kill -0 <the arthur run pid>` prints `Operation not permitted`;
  - `npm test` and `npm run check` stay green, and the structure test shows `job-sandbox.ts` at 220 lines or fewer.
- Ticket 2: `node --test test/mutate.test.ts` passes, with the outside-signal test not skipped. `npm run mutate` on that branch leaves every process outside its runs alive.

## Open questions
- On a Linux machine whose kernel lacks Landlock ABI 6, should jobs:
  - (a) start as today, with signals not scoped, the `core signals` doctor line saying so (not critical); or
  - (b) fail at their start?

  (b) has no fallback but `core.jobs.unsandboxed`, which drops the whole sandbox, so it would need a new option. The plan writes (a) until you decide.