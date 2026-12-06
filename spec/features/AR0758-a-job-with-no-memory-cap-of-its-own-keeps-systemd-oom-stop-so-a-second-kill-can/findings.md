# AR0758 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. systemd 252 has no SIGTERM path: its source sends SIGKILL to a running scope at the first out-of-memory kill

- Kind: fix
- Found by: 2026-12-06-worker-b1af99c5 (worker), 2026-12-06
- Where: `packages/core/docs/commands/spawn.md:108`, `packages/core/src/job-scope.ts:133`
- What: spawn.md says "an older systemd takes no `OOMPolicy` on a scope, and stops none", and AR0758's Done means "before 253 the SIGTERM path stays as it is". systemd's source at the tag v252, `src/core/scope.c:639-645` (`scope_notify_cgroup_oom_event`), read on GitHub: a kill in a scope in `SCOPE_START_CHOWN`, `SCOPE_RUNNING` or `SCOPE_STOP_SIGTERM` calls `scope_enter_signal(s, SCOPE_STOP_SIGKILL, SCOPE_FAILURE_OOM_KILL)`, SIGKILL with no SIGTERM first. The `scope.c` of v249, v250 and v251 has no `notify_cgroup_oom` in the scope's vtable (a search of each file finds none), so those stop none, as the doc says; v253 and v255 have the `OOM_CONTINUE` return this ticket relies on (v255 `scope.c:618-630`). Not run: there is no systemd 252 here. An inference from those lines: on systemd 252 (Debian 12 ships it) any out-of-memory kill in a job's scope, at whichever cap, kills the wrapper before it writes `state`, the mislabel of AR0740, and `OOMPolicy` cannot prevent it there. To reproduce: on a machine with systemd 252, the test "a job over its memory cap ends limit: memory, and another job with a cap keeps running" of `packages/core/test/scope.test.ts`.
- Suggestion: run that test on systemd 252. If the wrapper is killed: correct the line of spawn.md, and either have `arthur doctor` say that systemd 252 cannot record a memory kill, or start the wrapper outside the scope there. What stays out: systemd 253 and later, and 251 and earlier.
- Status: deferred (client summary)

## F2. Two comments still say systemd stops a job's scope after a kill, and the wrapper's SIGTERM check has no job's scope left to serve from systemd 253 on

- Kind: refactor
- Found by: 2026-12-06-worker-b1af99c5 (worker), 2026-12-06
- Where: `packages/core/src/job-memory.ts:22`, `packages/core/src/wrapper.ts:109`
- What: with `OOMPolicy=continue` on every job's scope from systemd 253 on (AR0758), systemd stops no job's scope after an out-of-memory kill there. The comment of `watchMemory` ("systemd stops a scope after an out-of-memory kill in it") and the one on the wrapper's SIGTERM handler read as if it still did; AR0758's Scope keeps `job-memory.ts` as it is, so they were left. The check itself (`watching.check() ?? halt("stop")`) now serves only a scope started before AR0758 and an `arthur stop` that comes within a second of a kill; by F1, no systemd before 253 sends that SIGTERM either (an inference from systemd's source, not run).
- Suggestion: reword the two comments to name the cases left; decide with F1 whether the SIGTERM check stays. What stays out: the sampler's own reading of `memory.events`.
- Status: deferred (client summary)

## F3. A test run that `npm run mutate` cuts at its deadline can leave a test's job running, and the kit's folder in /tmp

- Kind: test
- Found by: 2026-12-06-worker-b1af99c5 (worker), 2026-12-06
- Where: `test/mutate.ts:249`, `packages/core/src/job-scope.ts:68`
- What: at the end of this job two processes of its test runs were still there, 1 h 36 min old: a wrapper (`packages/core/src/wrapper.ts`, job `2026-12-06-worker-2f267abe` of a test, task `Go.`) and its fake agent, whose run was `{"steps":[{"waitFor":".../never"}]}`; the kit's folder of that test run was still in `/tmp` as well. `passes` in `test/mutate.ts` ends a test run at the deadline with SIGKILL and then kills its process group; `launch` starts a wrapper `detached`, in a group of its own, so that kill does not reach it, and a test file killed with SIGKILL runs neither its own cleanup nor the kit's at exit. An inference from the time they started, about where a call of `npm run mutate` that printed `not run (time)` ended: these two came from such a cut. `arthur stop`'s signal, SIGTERM to the wrapper, ended both, and the job's log said `ended: stopped`.
- Suggestion: have `test/mutate.ts` end a cut run with SIGTERM first, which the kit turns into its exit cleanup, and SIGKILL only after a grace; or have it kill what is left of the processes started under the run's temporary folder. What stays out: a wrapper's own life when no test run is cut.
- Status: deferred (client summary)
