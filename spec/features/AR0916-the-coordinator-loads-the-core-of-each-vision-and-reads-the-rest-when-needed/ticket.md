# AR0916 - The coordinator loads the core of each vision and reads the rest when needed

```json
{
  "id": "AR0916",
  "title": "The coordinator loads the core of each vision and reads the rest when needed",
  "date": "2026-12-30"
}
```

## Description

Of each project's vision the prompt keeps Purpose, What stays true, Not the goal and the list of the other headings. The rest is read before a scope question or a new ticket's Goal. The files stay as the owner wrote them.

## Goal

The largest single cut of the plan, about 12,000 tokens for Arthur's own vision. This is T10 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: refactor

## Done means

- A vision without those headings is given whole, so nothing is lost in silence.
- The prompt says where the rest is and when to read it.
- A new eval scenario whose answer is in a section not loaded; its right and wrong turn are tested.
- The tokens of the coordinator's first call, before and after, are in the ticket's outcome.
- Measured as the plan's "Measuring" says, before the next prompt ticket merges: a scenario that drops gets 5 more runs, and the ticket is reverted when it passes 6 or fewer of 8, or when any run breaks an approval, merge or secret rule.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/orchestration/src/context.ts`, `packages/orchestration/docs/commands/coordinator.md`, the scenario, tests.

Out:
- Every vision file.

## Decisions

- 2026-12-30: Source: T10 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-31: Ticket approved by the owner: AR0916, the coordinator loads the core of each vision, budget $5.01; the owner: "AR-D1020 1" (AR-D1020)
