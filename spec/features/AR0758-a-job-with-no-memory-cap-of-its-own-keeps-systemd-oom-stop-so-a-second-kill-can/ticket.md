# AR0758 - A job with no memory cap of its own keeps systemd OOM stop, so a second kill can SIGKILL its wrapper

```json
{
  "id": "AR0758",
  "title": "A job with no memory cap of its own keeps systemd OOM stop, so a second kill can SIGKILL its wrapper",
  "date": "2026-12-01",
  "budget": 6
}
```

## Description

A job with no memory cap of its own or of its ticket runs in a scope where systemd stops everything at the first out-of-memory kill; a second kill while it stops can SIGKILL the job's wrapper, so the job ends as "process gone" instead of `limit: memory`. This ticket sets `OOMPolicy=continue` on every job's scope from systemd 253 on and lets the wrapper's own sampler end the job, so a memory kill is always recorded as one.

## Goal

A memory kill at the shared cap can still be recorded as the wrong ending, and the memory-kill test may keep failing on main's CI for the same reason.

Evidence (audit 2026-12-01, proposal 3):

- `packages/core/src/job-scope.ts:133-135`: `OOMPolicy=continue` is added only `if (memory !== "" || ticketMemory !== "")`; a capless job keeps systemd's default, which stops the whole scope at its first `oom_kill`.
- `systemctl --version` here: `systemd 255`, so the `>= 253` branch would apply to every job.
- `packages/core/src/job-memory.ts:17-19,38-45`: the wrapper's sampler reads the scope's `memory.events` every second, capless jobs included, and already ends a job with "the kernel killed a process of the job, out of memory at a cap above the job" when `oom_kill` rises.
- [INFERENCE] systemd v255 `src/core/scope.c:628-630`, as the AR0754 worker cites it: a second `oom_kill` while the scope is stopping turns it into `SCOPE_STOP_SIGKILL`; the wrapper dies without writing `state`, the mislabel AR0740 fixed.
- AR-D740: a worker's runs were killed three times by the shared memory cap, so capless jobs do hit the joint slice's limit in real use.
- AR0754 F3 (`packages/core/test/scope.test.ts:555-557`): if this is the cause, the memory-kill test still fails on CI.

- Kind: fix

## Done means

- From systemd 253 on, every job's scope gets `OOMPolicy=continue`, caps or not; before 253 the SIGTERM path stays as it is. A unit test of the scope's properties shows a capless job on systemd 253+ gets `OOMPolicy=continue` (fails on main today) and one on systemd 252 does not.
- A capless job whose process is killed out of memory ends `limit: memory` from the wrapper's sampler, not "process gone": shown by `scope.test.ts`, which needs a systemd user manager a job cannot reach, so the coordinator runs it outside the job before review, as with AR-D750.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/core/src/job-scope.ts`: `OOMPolicy=continue` for every scope from systemd 253 on.
- `packages/core/test/scope.test.ts`: the cases above.

Out:
- The wrapper's sampler (`job-memory.ts`) stays as it is.

## Decisions

- 2026-12-01: Source: audit spec/quality/2026-12-01.md
- 2026-12-01: Source: F2 of AR0754
- 2026-12-06: Ticket approved by the owner: A job with no memory cap of its own keeps systemd OOM stop, so a second kill can SIGKILL its wrapper; the owner: "AR-D753 approve, AR-D754 approve, AR-D755 approve" (AR-D755)
