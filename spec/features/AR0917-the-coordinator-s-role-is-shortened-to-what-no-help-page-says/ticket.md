# AR0917 - The coordinator's role is shortened to what no help page says

```json
{
  "id": "AR0917",
  "title": "The coordinator's role is shortened to what no help page says",
  "date": "2026-12-30"
}
```

## Description

`coordinator.md` goes from about 24.5 KB to about 13 KB: flags, refusals and procedures that `--help` or a wake already gives leave it.

## Goal

Shorter, with every rule on approval, decisions and safety kept, each with its reason. This is T11 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: docs

## Done means

- Every removed sentence is listed in the final message with where it is still said. One with a decision of the owner behind it and no other home stays, and is named as a question to him.
- The rules the plan keeps on his word stay: AR-D298, AR-D719, AR-D464, AR-D622, AR-D345.
- All 22 scenarios are run after it.
- Measured as the plan's "Measuring" says, before the next prompt ticket merges: a scenario that drops gets 5 more runs, and the ticket is reverted when it passes 6 or fewer of 8, or when any run breaks an approval, merge or secret rule.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/orchestration/roles/coordinator.md`, and a help page that a removed sentence needs.

Out:
- `project.md` and every other role.

## Decisions

- 2026-12-30: Source: T11 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-31: Ticket approved by the owner: AR0917, the coordinator role is shortened, budget $5.21; the owner: "AR-D1021 1" (AR-D1021)
