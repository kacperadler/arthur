# AR0726 - An owner's budget decision on a pre-approved ticket does not lift its autopilot cap unless its words say 'the owner approved'

```json
{
  "id": "AR0726",
  "title": "An owner's budget decision on a pre-approved ticket does not lift its autopilot cap unless its words say 'the owner approved'",
  "date": "2026-11-19"
}
```

## Description

When the owner raises the budget of a ticket the coordinator pre-approved, his recorded answer to the budget question is enough for Arthur to continue its worker up to that amount. Today the raise counts only when the recorded text holds the words "the owner approved".

## Goal

- Kind: fix

On 2026-11-19 the owner answered a `--kind budget` decision raising a pre-approved ticket's budget from $3 to $6. `arthur decision answer` wrote its Decisions line ("- 2026-11-19: Raise <id> budget to $6; the owner: ... (<decision id>)"), and `arthur continue --budget 6` was still refused: `overBudget` in `packages/orchestration/src/plans.ts:95-101` lifts the cap only on a line matching `OWNER` (`plans.ts:25`, "the owner approved" or "approved by the owner"), so it depends on the coordinator's wording of `--decided`. `arthur continue --budget 6 --decision <id>` is refused too: `--decision goes with --budget 0`. The coordinator had to answer the decision a second time with "The owner approved ..." in its words.

## Done means

- A worker of a pre-approved ticket is continued or spawned above the policy budget, up to the amount the owner approved, when the ticket's Decisions hold, after the `Pre-approved by policy` line, the line of a `budget` decision of that ticket in the decision log that the owner answered in his own message, picking option 1, whatever the `--decided` words are.
- A `budget` decision answered with another option, one of another ticket, or a line written by hand still leaves the cap in place; the refusal names the way to lift it (a `budget` decision, `arthur decision ask --kind budget --ticket <id>`).
- Tests in `packages/orchestration/test/` for each: lifted by the owner's budget answer; kept for option 2, another ticket, a hand-written line. Each fails when its rule is removed.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/orchestration/src/plans.ts`: `overBudget` reads the decision log.
- `packages/orchestration/test/plans.test.ts`: the tests.
- `packages/orchestration/docs/`: the doc page that names the refusal.

Out:
- `--decision` with a budget above 0 on `arthur continue`.

## Decisions

- 2026-12-31: Ticket approved by the owner: AR0726, a recorded budget answer lifts the cap of a pre-approved ticket, budget $9.87; the owner: "AR-D1017 1" (AR-D1017)
- 2026-12-31: The line budget of orchestration goes from 3900 to 3950 (3912 lines), for the read of the owner's recorded raise. The branch also changes one line in both agent roles, outside the Scope, so its merge waits for the owner and is asked only after the medium-effort eval of AR0903 (M1), which must read the same role text as the one before it.
- 2027-01-01: Merge AR0726 (a recorded budget answer lifts the cap of a pre-approved ticket) into main; the owner: "AR-D1035 1" (AR-D1035)
