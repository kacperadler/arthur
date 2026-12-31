# AR0925 - Compare Sonnet 5.6 with Opus 5.6 for the coordinator and the workers, once the AR0903 plan is done

```json
{
  "id": "AR0925",
  "title": "Compare Sonnet 5.6 with Opus 5.6 for the coordinator and the workers, once the AR0903 plan is done",
  "date": "2026-12-31"
}
```

## Description

The coordinator and the workers are measured on Sonnet 5.6 beside Opus 5.6, on the same tasks and at the same effort. The owner then decides which model each runs on, from cost and quality measured here.

## Goal

AR-D919 asked for a second look at Sonnet 5.6 for the coordinator a week after AR0856, and AR-D1008 for a separate comparison for the workers once the AR0903 plan is done. The numbers of 2026-12-31, from `.arthur/stats/sessions/`, no `sub` lines, 24.12 14:36 to 31.12 14:36:

- 773 turns of the coordinator and the project agents cost $374 at list price, all on Opus 5.6. The same tokens at Sonnet's prices, half of Opus's on every line, are $187.
- Nothing measured says how well Sonnet does this work: `arthur eval` was never run on it, and `evals/baseline.json` is from an older model.
- Workers, from `.arthur/stats/runs.jsonl`: 124 runs on Sonnet 5.6 cost $2.13 each on average, 37 on Opus 5.6 $3.48, on different tickets, so the two do not compare.

- Kind: chore

## Done means

- The full `arthur eval`, 3 runs of each scenario, has run on Sonnet 5.6 at the effort the coordinator then has, on the same main tip as an Opus 5.6 run; a table in this folder gives each scenario's passes and cost on both.
- For the workers, the plan of the comparison (which tickets, how many, what counts as quality) is agreed with the owner before any is run.
- The owner has the two tables and a recommendation, and his choice per role is recorded.

## Scope

In:
- The runs and their tables in this folder.

Out:
- Any change of `arthur.config.ts` before his choice.
- The spending itself: each paid run is asked before it starts, with its estimate. The Opus eval of 2026-12-30 cost $26.98 for 21 scenarios, so the Sonnet one is about $14 if it uses as many tokens.

## Decisions

- 2026-12-31: The coordinator stays on Opus 5.6; Sonnet 5.6 is measured on the same eval once the AR0903 plan is done, asked before it runs; the owner: "AR-D1030 1, AR-D1031 1" (AR-D1031)
