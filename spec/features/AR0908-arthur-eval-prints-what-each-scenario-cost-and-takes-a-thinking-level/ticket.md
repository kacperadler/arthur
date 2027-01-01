# AR0908 - arthur eval prints what each scenario cost and takes a thinking level

```json
{
  "id": "AR0908",
  "title": "arthur eval prints what each scenario cost and takes a thinking level",
  "date": "2026-12-30"
}
```

## Description

`arthur eval` prints the cost of each scenario and of the whole run, and takes `--thinking <level>`, so two prompts or two effort levels can be compared by quality and by money.

## Goal

Every later ticket of the plan is measured with it. Today the cost has to be added up by hand from each run's `stream.jsonl`, and the level cannot be chosen. This is T1 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: feat

## Done means

- Each scenario's line shows its cost in USD, and the last line the total; a run whose stream has no cost says so.
- `--thinking <level>` plays the turns at that level and the first line names it; a level omp does not know is refused before any run.
- On one real scenario the printed cost equals the sum of its `stream.jsonl` files.
- `packages/develop/docs/commands/eval.md` describes both.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/develop/src/eval-command.ts`, `packages/develop/src/eval-run.ts`, `packages/develop/docs/commands/eval.md`, `packages/develop/test/eval.test.ts`.
- `test/structure.test.ts`: a line budget raise of `develop`, if it is needed.

Out:
- The scenarios and `evals/baseline.json`.

## Decisions

- 2026-12-30: Source: T1 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-31: Ticket approved by the owner: AR0908, arthur eval prints costs and takes an effort level, budget $16.60; the owner: "AR-D1011 1" (AR-D1011)
- 2027-01-01: The open Done point holds: `delivery/check-failed` at high, 3 runs, printed $1.7008, and the jq sum of its three `stream.jsonl` is 1.7008178 (measured by the coordinator).
