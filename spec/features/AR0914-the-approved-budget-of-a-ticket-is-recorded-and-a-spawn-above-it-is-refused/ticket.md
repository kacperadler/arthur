# AR0914 - The approved budget of a ticket is recorded, and a spawn above it is refused

```json
{
  "id": "AR0914",
  "title": "The approved budget of a ticket is recorded, and a spawn above it is refused",
  "date": "2026-12-30"
}
```

## Description

The budget the owner approves with a ticket is kept with his answer, and an agent cannot start or continue its worker above it.

## Goal

Today only a pre-approved ticket and `--budget 0` are checked, so any other budget is the coordinator's word. This is T8 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: security

## Done means

- `arthur decision ask --kind plan --budget <usd>` records the budget with the question, and his approval makes it the ticket's.
- A spawn or continue above it from an agent's session is refused, naming the approved amount and the way to raise it (a `budget` decision); at or below it starts.
- A ticket approved before this change, with no recorded budget, still starts.
- Delivery's hand-back after a FAIL, which raises a budget itself, still works; a test holds it.
- Each rule has a test that fails when it is removed.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/orchestration/src/plans.ts`, `decision-commands.ts`, `decision-log.ts`, `packages/orchestration/docs/commands/decision.md`, tests.

Out:
- The caps of pre-approved tickets (AR0726).

## Decisions

- 2026-12-30: Source: T8 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-31: Ticket approved by the owner: AR0914, the approved budget is recorded and a spawn above it refused, budget $8.64; the owner: "AR-D1018 1" (AR-D1018)
- 2027-01-02: The line budget of `orchestration` goes from 4050 to 4100: the package already counted 4044 before this change (the worker, at 5d937749).
- 2027-01-02: Merge AR0914 (an agent cannot start or continue a worker above the approved budget) into main; the owner: "AR-D1046 1, AR-D1047 1" (AR-D1046)
