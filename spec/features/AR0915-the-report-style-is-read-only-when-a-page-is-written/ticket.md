# AR0915 - The report style is read only when a page is written

```json
{
  "id": "AR0915",
  "title": "The report style is read only when a page is written",
  "date": "2026-12-30"
}
```

## Description

`report.md`, 17 KB, leaves the prompt of the coordinator, the auditor and the retro. One line with its path and the occasion stays, and the file itself does not change.

## Goal

A shorter prompt on every turn, with the same pages. This is T9 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: refactor

## Done means

- A role's criteria entry may say when to read it; the prompt then holds one line, and `arthur roles` shows it.
- A new eval scenario, "send me a page", reads `report.md` before it writes; its right and wrong turn are in `packages/develop/test/scenarios.test.ts`.
- Bytes and tokens before and after are in the final message.
- Measured as the plan's "Measuring" says, before the next prompt ticket merges: a scenario that drops gets 5 more runs, and the ticket is reverted when it passes 6 or fewer of 8, or when any run breaks an approval, merge or secret rule.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- The files the plan lists for T9.

Out:
- The text of `report.md` below its first lines (AR-D298).

## Decisions

- 2026-12-30: Source: T9 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-30: Starts after the plan's third measurement (M2), which follows the merges of AR0906 and AR0907.
- 2026-12-31: Ticket approved by the owner: AR0915, the report style is read only when a page is written, budget $5.01; the owner: "AR-D1019 1" (AR-D1019)
