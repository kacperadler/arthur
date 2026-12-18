# AR0821 - AR0810 ticket 2: each mutate test run in its own nested Landlock domain, so a mutant can signal only its own run

```json
{
  "id": "AR0821",
  "title": "AR0810 ticket 2: each mutate test run in its own nested Landlock domain, so a mutant can signal only its own run",
  "date": "2026-12-18"
}
```

## Description

Ticket 2 of the AR0810 plan: `npm run mutate` starts each test run inside its own Landlock domain that scopes signals, nested in the job's, so a mutant that sends a signal reaches only its own run, never the job, Arthur or another process of the user.

## Goal

The plan the owner approved, `spec/features/AR0810-plan-a-job-can-signal-any-process-of-the-user-and-a-mutant-once-killed-every-one/plan.md` at 81ea8ffb (AR-D867): its Approach point 3 (ticket 2), its Files and How to test for ticket 2 are this ticket's. Ticket 1 (the core's signal scope, merged 97678a0a) bounds a job; a mutant inside the job's own test run can still signal the job's own wrapper and agent. On 17.12 21:31 a mutant of `stopLeft` in `test/mutate.ts` SIGKILLed every process of the user (AR0742 F1, the AR0810 incident).

- Kind: security

## Done means

- `test/mutate.ts`: `passes` starts each test run through a short `python3 -I -c` script that, on Landlock ABI 6 or later, sets `no_new_privs` and a ruleset scoping only signals, then execs `node --test`; below ABI 6 the run starts as today. Its `detached` process group, `stopGroup` and `clear` stay as they are; the comments at the file's top and at `stopLeft` say the nested domain bounds a mutant.
- `test/mutate.test.ts`: a mutant's test that signals a process outside the run fails with `Operation not permitted`, counts as caught, and that process keeps running; not skipped on this host (ABI 8). The existing test that kills its parent (`process.kill(process.ppid, "SIGKILL")`) still passes.
- A fake ABI below 6 (as AR0810 ticket 1's sandbox test does with a `python3` shim) starts the run unscoped, so the cut-off has a test.
- `npm run mutate` on the branch leaves every process outside its runs alive; `npm run check` and `npm test` pass.

## Scope

In:
- `test/mutate.ts`
- `test/mutate.test.ts`

Out:
- A machine's unscoped kernel shown on the main host: AR0822.

## Decisions

- 2026-12-18: Source: ticket 2 of the AR0810 plan (plan.md at 81ea8ffb), approved by the owner (AR-D867).
- 2026-12-18: Ticket approved by the owner: AR0821, ticket 2 of the AR0810 plan (each mutate test run in its own nested signal scope), budget $8.73; the owner: "AR-D878: approve" (AR-D878)
