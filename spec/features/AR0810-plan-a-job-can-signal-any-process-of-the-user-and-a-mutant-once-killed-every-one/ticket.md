# AR0810 - Plan: a job can signal any process of the user, and a mutant once killed every one of them

```json
{
  "id": "AR0810",
  "title": "Plan: a job can signal any process of the user, and a mutant once killed every one of them",
  "date": "2026-12-18"
}
```

## Description

Any job (a mutant, a test, an agent's command) can send a signal to any process of Arthur's user: the daemon, the coordinator and every other job. On 17.12 at 21:31 a mutant did, and everything died. This ticket is a plan comparing the ways to keep a job's signals inside its own processes on this host, and what the owner would install.

## Goal

Evidence:
- AR0742 `findings.md` F1: on 2026-12-17 at 21:31 a mutant of `stopLeft` SIGKILLed every pid in `/proc`, the user's systemd manager and every job included.
- `test/mutate.ts:252-266`: each mutant's test run is a plain detached child of the user.
- `packages/core/src/job-sandbox.ts:10-17`: Landlock (writes and hidden reads) plus seccomp for io_uring and Unix sockets; nothing limits `kill`.
- In a job: `unshare -Upfr --mount-proc` gives `cannot open /proc/self/uid_map: Permission denied`; `/proc/sys/kernel/apparmor_restrict_unprivileged_userns` is `1`; Landlock ABI `4` (signal scoping needs ABI 6, Linux 6.12; this host runs 6.8).
- `test/mutate.ts:318-322` makes only `stopLeft` safe against today's mutation types; AR0742 F3 shows one hand edit undoes that.

- Kind: security
- Plan: yes

## Done means

- A plan, approved by the owner, that compares at least: a pid namespace allowed by an AppArmor profile the owner installs; Landlock signal scoping where the kernel has it; a systemd-level boundary. For each: what it stops, what the owner installs and where, what it costs a job, and where mutate's test runs fit.
- It picks one and splits the build into tickets.

## Scope

In:
- A plan only.

Out:
- Building it, until the plan is approved.
- The fork race in `stopLeft` (AR0742 F2), until the plan picks a mechanism.

## Decisions

- 2026-12-18: Source: audit spec/quality/2026-12-18.md
- 2026-12-18: Source: F1 of AR0742
- 2026-12-18: Plan of AR0810 approved: Landlock signal scoping, after the owner kernel install and reboot; the owner: "AR-D867: approve" (AR-D867)
- 2026-12-18: Plan approved by the owner: plan.md at 81ea8ffb; the owner: "AR-D867: approve" (AR-D867)
- 2026-12-18: Line budget: the core's line budget rises by 14, from 7722 to 7736, for the `core signals` doctor requirement and the signal scope in the sandbox (ticket 1 of the plan).
