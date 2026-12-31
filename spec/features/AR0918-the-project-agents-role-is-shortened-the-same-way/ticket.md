# AR0918 - The project agents' role is shortened the same way

```json
{
  "id": "AR0918",
  "title": "The project agents' role is shortened the same way",
  "date": "2026-12-30"
}
```

## Description

`project.md` goes from about 17 KB to about 10 KB, by the same rule as the coordinator's role.

## Goal

Shorter, with who owns a job and what a role agent may do kept. This is T12 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: docs

## Done means

- Every removed sentence is listed as in the coordinator's ticket.
- `after-restart-agent` and three existing fixtures replayed as a project agent are run before and after.
- After its merge the work stops: the owner gets the cost and quality before and after (condition 3), and T13 to T15 wait for his word.
- Measured as the plan's "Measuring" says, before the next prompt ticket merges: a scenario that drops gets 5 more runs, and the ticket is reverted when it passes 6 or fewer of 8, or when any run breaks an approval, merge or secret rule.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/orchestration/roles/project.md`, the three replayed scenarios.

Out:
- `coordinator.md`.

## Decisions

- 2026-12-30: Source: T12 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-30: The owner (AR-D1010): "After T12, stop and show me the cost and quality before and after. T13 to T15 start only if I say so."
- 2026-12-31: Ticket approved by the owner: AR0918, the project agents role is shortened, budget $5.21; the owner: "AR-D1022 1" (AR-D1022)
