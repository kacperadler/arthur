# AR0913 - An agent cannot start a worker without a ticket

```json
{
  "id": "AR0913",
  "title": "An agent cannot start a worker without a ticket",
  "date": "2026-12-30"
}
```

## Description

`arthur spawn` refuses a worker whose task names no ticket when an agent runs it. Today the approval of a ticket is checked, but a worker with no ticket at all starts.

## Goal

No paid work without the owner's approval, held by code. The plan's section "Hard rules" lists what a spawn lets through today. This is T7 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: security

## Done means

- A worker task with no `Ticket:` line is refused from the coordinator's session, a project agent's and a role agent's, before any worktree or record, with a reason that says what to do.
- The same spawn from the owner's own terminal starts; other kinds of job and `arthur continue` are unchanged.
- A test per session type, each failing when the rule is removed.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/orchestration/src/spawn-rules.ts`, `packages/orchestration/docs/commands/coordinator.md`, tests.

Out:
- The budget (the next ticket) and `--ignore-restart`.

## Decisions

- 2026-12-30: Source: T7 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-31: Ticket approved by the owner: AR0913, an agent cannot start a worker without a ticket, budget $8.64; the owner: "AR-D1016 1" (AR-D1016)
- 2027-01-01: Line budget of `orchestration` 3950 to 4000 (3954 lines counted by the test before the last shortening).
- 2027-01-01: Merge AR0913 (an agent cannot start a worker without a ticket) into main; the owner: "AR-D1039 1" (AR-D1039)
