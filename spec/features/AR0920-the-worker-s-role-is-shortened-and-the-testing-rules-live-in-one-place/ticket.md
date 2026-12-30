# AR0920 - The worker's role is shortened, and the testing rules live in one place

```json
{
  "id": "AR0920",
  "title": "The worker's role is shortened, and the testing rules live in one place",
  "date": "2026-12-30"
}
```

## Description

`verify.md` becomes the one place for how a change is proved; `worker.md` and `styleguide.md` stop repeating it, and the coordinator's extra line at each spawn goes.

## Goal

The testing rules once per job, as the owner asked. This is T14 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: docs

## Done means

- The table "Testing rules" of the plan holds, checked by the search it names.
- `worker.md` keeps a fallback for a project with no `verify.md`.
- First-round PASS of 20 tickets before and after; reverted when it falls by 15 points or more.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- The files the plan lists for T14.

Out:
- What fails a branch (`review.md`).

## Decisions

- 2026-12-30: Source: T14 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-30: The owner (AR-D1010): "After T12, stop and show me the cost and quality before and after. T13 to T15 start only if I say so."
