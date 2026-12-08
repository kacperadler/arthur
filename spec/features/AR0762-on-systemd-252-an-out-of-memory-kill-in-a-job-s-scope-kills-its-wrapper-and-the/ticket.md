# AR0762 - On systemd 252 an out-of-memory kill in a job's scope kills its wrapper, and the job ends failed: process gone

```json
{
  "id": "AR0762",
  "title": "On systemd 252 an out-of-memory kill in a job's scope kills its wrapper, and the job ends failed: process gone",
  "date": "2026-12-08",
  "budget": 6
}
```

## Description

On a machine with systemd 252 (Debian 12), the first out-of-memory kill in a job's scope makes systemd SIGKILL every process in it, the job's wrapper included. The job then ends `failed: process gone`, and nobody can tell a memory problem from a crash. With this fix the dead-job sweep reads the kernel's kill lines for the job's scope and ends such a job `limit: memory`, with those lines in its log; the docs stop saying an older systemd stops nothing.

## Goal

The vision runs jobs on other machines over SSH, and Debian 12 is a common OS for them. A job over its memory cap there must end as a memory limit, not as a vanished process.

Evidence (audit 2026-12-08, proposal 2):

- systemd v252 `src/core/scope.c`, `scope_notify_cgroup_oom_event`: for a scope in `SCOPE_RUNNING` or `SCOPE_STOP_SIGTERM` it calls `scope_enter_signal(s, SCOPE_STOP_SIGKILL, SCOPE_FAILURE_OOM_KILL)`, SIGKILL to every process at the first kill. The v252 NEWS: "scope units now also provide oom-kill status". The call is absent from v245, v247, v249 and v251.
- `packages/core/src/job-scope.ts:133-134`: `OOMPolicy=continue` is set only from systemd 253; on 252 the wrapper sits inside the scope (`job-scope.ts:62`).
- `packages/core/test/scope.test.ts:459,462,465` pin `systemd 252 (252.39-1~deb12u1)` to get no `OOMPolicy`.
- `packages/core/src/job-records.ts:102`: a job whose wrapper is gone ends `failed: process gone` after two sweeps, without reading the kernel's log, although `oomKills(unit, since)` in `packages/core/src/job-memory.ts:73` already finds a scope's kill lines.
- `packages/core/docs/commands/spawn.md:108` says "an older systemd takes no `OOMPolicy` on a scope, and stops none", wrong for 252; the comments at `job-memory.ts:22` and `wrapper.ts:109` say systemd stops a scope with SIGTERM (F2 of AR0758).

- Kind: fix

## Done means

- When the dead-job sweep finds a job's wrapper gone and `oomKills` finds a kill in the job's scope since its run started, the job ends `limit: memory: ...` with the kernel's lines in its log; with no kill found it still ends `failed: process gone`.
- A new test of the sweep, with the kernel log stubbed as `packages/core/test/scope.test.ts:498-501` stubs `journalctl`, covers both cases; the kill case fails on main today and passes after.
- `spawn.md`, `stop.md` and the comments at `job-memory.ts:22` and `wrapper.ts:109` say what systemd 252 and 253+ really do.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/core/src/job-records.ts`: the sweep asks `oomKills` before ending a job `process gone`.
- `packages/core/src/job-memory.ts`, `packages/core/src/wrapper.ts`: the two comments.
- `packages/core/docs/commands/spawn.md`, `packages/core/docs/commands/stop.md`: the 252 sentence.
- `packages/core/test/`: the sweep test above.

Out:
- Running the wrapper outside the scope on 252, or as a service.

## Decisions

- 2026-12-08: Source: audit spec/quality/2026-12-08.md
- 2026-12-08: Source: F1 of AR0758
