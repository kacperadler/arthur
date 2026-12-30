# AR0919 - The rule on a check's time limit is stated once for every job

```json
{
  "id": "AR0919",
  "title": "The rule on a check's time limit is stated once for every job",
  "date": "2026-12-30"
}
```

## Description

The line on running a check with a time limit moves from five roles into `every-job.md`.

## Goal

Each rule once per job. This is T13 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: docs

## Done means

- The line is in `every-job.md` only, and the search the plan names finds it once per assembled prompt.
- The next 10 reviews and audits: checks killed at 300 s, against the 10 before.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- The files the plan lists for T13.

Out:
- The testing rules (the next ticket).

## Decisions

- 2026-12-30: Source: T13 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-30: The owner (AR-D1010): "After T12, stop and show me the cost and quality before and after. T13 to T15 start only if I say so."
