# AR0921 - The reviewer's role and the review criteria are shortened

```json
{
  "id": "AR0921",
  "title": "The reviewer's role and the review criteria are shortened",
  "date": "2026-12-30"
}
```

## Description

`reviewer.md` and `review.md` lose what `verify.md`, `every-job.md` or the structure test already holds.

## Goal

Shorter, with the same findings. This is T15 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: docs

## Done means

- Every removed sentence is listed with where it is still said.
- The ten replays before and after: reverted when a known blocker is missed.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- The files the plan lists for T15.

Out:
- The `Recheck:` line and the verdict format.

## Decisions

- 2026-12-30: Source: T15 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-30: The owner (AR-D1010): "After T12, stop and show me the cost and quality before and after. T13 to T15 start only if I say so."
