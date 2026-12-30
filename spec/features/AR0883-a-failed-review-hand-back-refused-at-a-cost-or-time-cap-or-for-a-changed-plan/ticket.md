# AR0883 - A failed review hand-back refused at a cost or time cap, or for a changed plan, waits forever and tells nobody

```json
{
  "id": "AR0883",
  "title": "A failed review hand-back refused at a cost or time cap, or for a changed plan, waits forever and tells nobody",
  "date": "2026-12-29",
  "budget": 5
}
```

## Description

After a review says FAIL, Arthur gives the branch back to its worker by itself. When that is refused because the ticket has reached its money or time cap, or because its approved plan changed, the hand-back waits forever and nobody hears of it. After this ticket the session that owns the worker is told once, with the reason.

## Goal

The ticket stops after a FAIL while its owner has been told that Arthur is carrying on. Nobody learns that the cap or the plan needs a decision. Evidence, from the audit of 2026-12-29 at `6d2368c9`:

- `packages/delivery/src/hand-back.ts:73`: `step` ends the hand-back and tells the owner only for a refusal by `core` or delivery, or for an error that is not a refusal. Any other plugin's refusal keeps the step without a word.
- `packages/resources/src/feature-guard.ts:16-20`: a ticket at its money or time cap is refused on every try, because what it has spent never goes down.
- Reproduced by the audit with the real `featureGuard` and a $5 cap: the continue was refused 6 times with `feature cap budgetUsd reached: $6.0000 of $5`, the record stayed at step `continue`, and no `coordinator-message` was sent. The review's wake still said that Arthur hands the branch back (`packages/delivery/roles/coordinator/review-failed.md`).
- `packages/orchestration/src/plans.ts`, `unplanned`: a `- Plan: yes` ticket whose `plan.md` is no longer the approved one is refused the same way. Read in the code, not run.
- AR0251 fixed this for `core` and delivery refusals, AR0881 for a spent pre-approved budget, AR0746 for room. Each fix covered one refusal.

- Kind: fix

## Done means

- A hand-back refused at a ticket's money cap, at its time cap, or because its approved plan changed ends, and its worker's owner gets one `coordinator-message` naming the refusal. A test for each fails before the change.
- This holds for each step that starts a job: the continue with the findings, the continue to run the checks, and the next review.
- A refusal by `maxAgents`, for lack of room or for a due restart keeps the step and its retry, and sends no message; a test for each.
- Delivery tells the two kinds apart by what the refusing plugin provides, not by the wording of its refusal: a test with a reworded refusal gives the same result.
- `docs/plugin-api.md`, the "Hand-back" part of `packages/delivery/docs/commands/review.md`, `review-failed.md` and the header of `hand-back.ts` say what now happens.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/delivery/src/hand-back.ts`, `packages/delivery/docs/commands/review.md`, `packages/delivery/roles/coordinator/review-failed.md` and delivery's hand-back tests.
- `packages/resources/src/` and `packages/orchestration/src/`: what each provides so delivery knows a refusal that no wait lifts, with its tests.
- `docs/plugin-api.md`: one line for it.

Out:
- How a pre-approved budget is raised (AR0726).

## Decisions

- 2026-12-29: Source: audit spec/quality/2026-12-29.md
- 2026-12-29: Source: F1 of AR0746
- 2026-12-29: Source: F1 of AR0881
- 2026-12-29: Ticket approved by the owner: AR0883, a refused hand-back after a failed review tells the agent that owns the work, budget $9.69; the owner: "AR-D960 AR-D961 AR-D962 AR-D963 AR-D964 AR-D965 AR-D966 AR-D967 AR-D968 AR-D969 AR-D970 AR-D971 AR-D972 yes" (AR-D960)
- 2026-12-30: Merge AR0883 (a refused hand-back after a failed review tells the agent in charge) into main; the owner: "AR-D985 1" (AR-D985)
