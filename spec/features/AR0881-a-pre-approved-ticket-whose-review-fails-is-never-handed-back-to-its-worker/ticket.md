# AR0881 - A pre-approved ticket whose review fails is never handed back to its worker, since the budget cap refuses it without a word

```json
{
  "id": "AR0881",
  "title": "A pre-approved ticket whose review fails is never handed back to its worker, since the budget cap refuses it without a word",
  "date": "2026-12-27",
  "budget": 9.69
}
```

## Description

When a review fails, Arthur gives the branch back to its worker by itself. For a ticket pre-approved by policy it asks for more money than the policy allows, is refused, says nothing and waits for ever. After this ticket the worker goes on within the pre-approved budget, and when that is spent the coordinator is told at once.

## Goal

The hand-back of a pre-approved ticket's FAIL starts by itself, and one that cannot start is never silent.

- Kind: fix

Evidence, from AR0879 (pre-approved with $3 of the $3 cap):

- `packages/delivery/src/hand-back.ts:146-149`: `resume` continues the worker with a budget of cost plus budget, here $1.60 + $3 = $4.60.
- `packages/orchestration/src/plans.ts:94-100`: `overBudget` refuses more than the pre-approved $3 unless the owner approved the ticket after it. No end of another job lifts that refusal.
- `packages/delivery/src/hand-back.ts:71`: a refusal by any plugin but the core and delivery keeps the step for the next `job-ended` and tells nobody.
- What happened: the review ended FAIL on 2026-12-27 at 03:01:44, with no other job in a run. The hand-back stood at step `continue` until the coordinator continued the worker by hand at 08:00. In between `.arthur/events.jsonl` holds no `room-refused` event and no message about the hand-back, so it was not refused for room (AR0746 is that case). The refusal itself is written nowhere; that it was `overBudget` is read from the code and these numbers.
- AR0699, the one other pre-approved ticket with a FAIL review, was handed back by itself: the owner had approved it after the pre-approval, which lifts the cap.
- At 08:22 the worker's run ended finished ($2.79 spent), a job end with no other job in a run and room for 5: the hand-back still stood at step `continue`, nothing was logged, and the coordinator started the next review by hand.

## Done means

1. A FAIL review of a pre-approved ticket with cost below its pre-approved budget continues its worker by itself, with that pre-approved budget as the total: never more, and never the owner's yes assumed. A test fails on main today.
2. When the pre-approved budget is already spent, the hand-back ends and the worker's owner gets delivery's `stopped: <error>` message at once, with the refusal's words. A test holds it.
3. A pre-approved ticket the owner approved afterwards, and a ticket that was not pre-approved, get cost plus budget as today. A test holds each.
4. The same rule holds for the hand-back's other continue, the one for a tip whose checks did not run or that conflicts with main.
5. A refusal at `maxAgents`, for room or for a restart that is due still keeps the step, as today.
6. `packages/delivery/docs/commands/review.md`, "Hand-back", says the budget rule and what ends the hand-back.
7. `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/delivery/src/hand-back.ts`: the budget of a continue, and the end when none is left.
- `packages/orchestration/src/plans.ts`: the pre-approved budget that holds for a ticket, given to delivery through the host (a plugin never imports another).
- `packages/delivery/test/hand-back.test.ts` and `packages/orchestration/test/`: the tests above.
- `packages/delivery/docs/commands/review.md`, and the orchestration page that lists what it provides, if one does.

Out:
- A hand-back refused for room: AR0746, which changes the same file.
- What lifts a pre-approved budget: AR0726.
- The size of the cap.

## Decisions

- 2026-12-27: Source: the hand-back of AR0879, which stood from 03:01 to 08:00
- 2026-12-28: Ticket approved by the owner: AR0881, a pre-approved ticket whose review fails goes back to its worker, budget $9.69; the owner: "AR-D954 yes" (AR-D954)
- 2026-12-28: Merge AR0881 (a pre-approved ticket whose review fails goes back to its worker within its approved budget) into main; the owner: "AR-D957 yes" (AR-D957)
