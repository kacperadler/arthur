# AR0754 - Review 1

- Job: 2026-11-29-review-e5704b90
- Branch: arthur/2026-11-29-worker-1850edc1
- Commit reviewed: 61a4d5832fc968a955183d2043e4ee8ca63520e7
- Verdict: PASS

## Final message

PASS

On the three points you asked about, the branch is sound: the three-step wait uses no sleep and no blind retry, a timed-out wait reports what held at that moment, and F1 and F2 are both real. I judged only `packages/core/test/scope.test.ts` and `findings.md`, as you asked.

- **No sleep, no blind retry** (`packages/core/test/scope.test.ts:555-557`): the test waits three times, once for each state, and each wait is a single `until` call. They are: the hog's pid in its file, the hog no longer running (a zombie counts as gone, through `running`), and the job's `state` being `ended` with a `reason`. None of them repeats an action. `until` (`packages/core/src/until.ts`) checks every 20 ms up to 20 s and then throws, naming what it waited for. The assertions themselves are unchanged: `ABOVE`, no `arthur stop`, and the kernel's line naming the pid. The pid now comes from the first wait rather than a second read of the file, so it is the same value.
- **The failure message names what held** (`packages/core/test/scope.test.ts:549-554`): when a wait runs out, `told` fails with `until`'s message plus four things:
  - the slice's `memory.events`;
  - whether the hog (pid from its file) still runs;
  - whether the wrapper (pid from the job's `pid` file, which `wrapper.ts:111` writes with `process.pid`) still runs;
  - the job's log.

  A pid file that is missing reads `NaN`, which `running` reports as "is gone", so the message is still produced without throwing.
- **F1 is real:** I reproduced it. With `taskset -c 0 yes` loading core 0, I ran `taskset -c 0 node --import @arthur/core/testing --test packages/delivery/test/fake-npm.test.ts` 10 times. One run failed with `actual: { status: null, signal: 'SIGTERM', out: "...ready\n" }`, the wording F1 gives.
  - The installed npm (`@npmcli/run-script/lib/signal-manager.js`) only sets its forwarding handlers in `add`, after it spawns the script.
  - npm died of the signal and the script was never signalled; `close` then waited until the script let go of the pipe. That fits F1's 10.6 s.
  - The test sends no memory cap, so this is a separate cause from the memory-kill test, as F1 says.
- **F2 is real as a code path:** `ownLimits` (`packages/core/src/job-scope.ts:131-139`) adds `OOMPolicy=continue` only when the job or its ticket has a memory cap. So the scope of a job with no cap gets systemd's default, which stops the scope at an out-of-memory kill. This machine runs systemd 255. F2's reading of `scope_notify_cgroup_oom_event` (a further kill while in `stop-sigterm` goes to `stop-sigkill`) matches what I know of systemd's source. I did not open that source here. F2 says plainly that its link to the CI failures is not shown.

## Notes
- (risk) `packages/core/test/scope.test.ts:555-557`: the test still fails on CI if F2 is the cause. The waits now total up to 60 s instead of 20 s and the failure names what held, but systemd SIGKILLing the wrapper would still end in "waited 20 s for <id>'s end". This ticket's change gives a diagnosis, not the fix the ticket asks for ("CI on main fails only for a real fault"). The ticket's "cause named, with evidence" point is unmet; the worker says so and leaves it to F2.
- (minor) `packages/core/test/scope.test.ts:552`: `show()` calls `execFileSync` inside the catch. If `systemctl` fails there, its error replaces the timed-out wait's message.
- (minor) `packages/core/test/scope.test.ts:557`: an `endedWith` that returns `stopped` fails at `assert.equal` without the log or `memory.events`. Only a wait that runs out gets those.

## Checks
- `node --import @arthur/core/testing --test packages/core/test/scope.test.ts` on 61a4d583, in this job: tests 27, pass 14, fail 0, skipped 13. The test at line 536 was among the skipped ones because a job cannot reach the user's systemd. That it passes rests on your 10 one-core runs (27/27) and your `wrapper.ts:109` mutant (actual `stopped`).
- F1 repro, as above: 1 of 10 runs failed with `signal: 'SIGTERM'` and no `caught`. Afterwards `pgrep -x yes` found nothing left running.
- Not run, as you asked: `npm run check`, `npm test`, `npm run mutate`.

PASS