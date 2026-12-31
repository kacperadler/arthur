# AR0912 - A worker sees its budget and commits before it runs out

```json
{
  "id": "AR0912",
  "title": "A worker sees its budget and commits before it runs out",
  "date": "2026-12-30"
}
```

## Description

A worker is told its budget at the start, gets one message at 75%, and at 90% cannot go on with uncommitted work before it commits.

## Goal

At least nine decisions of the owner raised a budget so that a worker could commit or run its checks again. The plan's section "Budget" binds this ticket. This is T6 of the approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`), which binds it: read it first.

- Kind: feat

## Done means

- At the start of each run: the total for all runs, what is spent, what is left, and the wording of the plan. One message at 75%. Nothing else, no countdown.
- At 90% with uncommitted tracked files, the next tool call that is not a `git` command is refused once, with the reason; without changes nothing is refused.
- The same on another machine, held by the fake machine; nothing for a job with no limit.
- One real omp job shows that the messages arrive.
- After the merge: the next 20 workers against the 20 before, counted by stops at the budget and work uncommitted at the stop.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/core/src/budget.ts` (new), `packages/core/src/wrapper.ts`, `packages/core/docs/commands/spawn.md`, tests.
- `test/structure.test.ts`: the core's raise the plan expects.

Out:
- The limits themselves and `arthur continue --budget`.

## Decisions

- 2026-12-30: Source: T6 of the AR0903 plan (plan.md at 8620a792), approved by the owner (AR-D1005).
- 2026-12-31: Ticket approved by the owner: AR0912, a worker sees its budget and commits before it runs out, budget $16.60; the owner: "AR-D1015 1" (AR-D1015)
- 2026-12-31: The core's line budget goes from 7850 to 7900, for the new extension budget.ts; the plan expected 7850, which AR0895 already used.
