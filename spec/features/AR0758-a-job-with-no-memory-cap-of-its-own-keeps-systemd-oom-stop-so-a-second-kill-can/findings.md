# AR0758 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. systemd 252 has no SIGTERM path: its source sends SIGKILL to a running scope at the first out-of-memory kill

- Kind: fix
- Found by: 2026-12-06-worker-b1af99c5 (worker), 2026-12-06
- Where: `packages/core/docs/commands/spawn.md:108`, `packages/core/src/job-scope.ts:133`
- What: spawn.md says "an older systemd takes no `OOMPolicy` on a scope, and stops none", and AR0758's Done means "before 253 the SIGTERM path stays as it is". systemd's source at the tag v252, `src/core/scope.c:639-645` (`scope_notify_cgroup_oom_event`), read on GitHub: a kill in a scope in `SCOPE_START_CHOWN`, `SCOPE_RUNNING` or `SCOPE_STOP_SIGTERM` calls `scope_enter_signal(s, SCOPE_STOP_SIGKILL, SCOPE_FAILURE_OOM_KILL)`, SIGKILL with no SIGTERM first. The `scope.c` of v249, v250 and v251 has no `notify_cgroup_oom` in the scope's vtable (a search of each file finds none), so those stop none, as the doc says; v253 and v255 have the `OOM_CONTINUE` return this ticket relies on (v255 `scope.c:618-630`). Not run: there is no systemd 252 here. An inference from those lines: on systemd 252 (Debian 12 ships it) any out-of-memory kill in a job's scope, at whichever cap, kills the wrapper before it writes `state`, the mislabel of AR0740, and `OOMPolicy` cannot prevent it there. To reproduce: on a machine with systemd 252, the test "a job over its memory cap ends limit: memory, and another job with a cap keeps running" of `packages/core/test/scope.test.ts`.
- Suggestion: run that test on systemd 252. If the wrapper is killed: correct the line of spawn.md, and either have `arthur doctor` say that systemd 252 cannot record a memory kill, or start the wrapper outside the scope there. What stays out: systemd 253 and later, and 251 and earlier.
- Status: open

## F2. Two comments still say systemd stops a job's scope after a kill, and the wrapper's SIGTERM check has no job's scope left to serve from systemd 253 on

- Kind: refactor
- Found by: 2026-12-06-worker-b1af99c5 (worker), 2026-12-06
- Where: `packages/core/src/job-memory.ts:22`, `packages/core/src/wrapper.ts:109`
- What: with `OOMPolicy=continue` on every job's scope from systemd 253 on (AR0758), systemd stops no job's scope after an out-of-memory kill there. The comment of `watchMemory` ("systemd stops a scope after an out-of-memory kill in it") and the one on the wrapper's SIGTERM handler read as if it still did; AR0758's Scope keeps `job-memory.ts` as it is, so they were left. The check itself (`watching.check() ?? halt("stop")`) now serves only a scope started before AR0758 and an `arthur stop` that comes within a second of a kill; by F1, no systemd before 253 sends that SIGTERM either (an inference from systemd's source, not run).
- Suggestion: reword the two comments to name the cases left; decide with F1 whether the SIGTERM check stays. What stays out: the sampler's own reading of `memory.events`.
- Status: open
