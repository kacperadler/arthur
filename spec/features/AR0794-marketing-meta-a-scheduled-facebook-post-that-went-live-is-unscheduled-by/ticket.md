# AR0794 - marketing-meta: a scheduled Facebook post that went live is unscheduled by deleting it, and a deleted one leaves its draft stuck

```json
{
  "id": "AR0794",
  "title": "marketing-meta: a scheduled Facebook post that went live is unscheduled by deleting it, and a deleted one leaves its draft stuck",
  "date": "2026-12-15",
  "budget": 8
}
```

## Description

A Facebook post scheduled with `arthur meta` keeps the state `scheduled` in its draft after Meta publishes it at its time. An `unschedule` after that time then sends `DELETE` for the live public post, and the owner's yes to cancel a future post removes one that is already out. A scheduled post deleted the documented way leaves its draft `scheduled`, and no command can edit or drop it again. After this ticket `unschedule` refuses once the slot has passed, and names `arthur meta delete facebook <id>` instead; it refuses an id that is not on the project's Page; and `delete` frees the draft of a scheduled post that went live.

## Goal

An approval to cancel a future post silently deletes a live one on the owner's public Page. A post deleted the documented way leaves a draft no command can move again.

Evidence (audit `spec/quality/2026-12-15.md`, proposal 1):
- `packages/marketing-meta/src/meta-writes.ts:70`: a schedule records `{ state: "scheduled", id, at }`; nothing in `src/` moves Facebook's state out of `scheduled`.
- `meta-writes.ts:87-95`: `unschedule` checks only `state.state === "scheduled"`, never `state.at` against `host.clock.now()`, then sends `DELETE /{state.id}`.
- `meta-writes.ts:29`: publish or schedule of such a draft is refused with "unschedule it first", pointing the agent at that delete.
- `meta-writes.ts:105`: `delete facebook <id>` resets only a draft whose state is `published`.
- `meta-writes.ts:89-91` against `:101`: `unschedule` takes `state.id` from `draft.json` without the Page check `remove()` has (AR0785 F1).
- `test/meta-writes.test.ts:170-205`: no test moves the clock past the slot.
- `test/structure.test.ts:42`: marketing-meta is at its line budget, so the fix needs a raise.

- Kind: security

## Done means

- `unschedule` of a draft whose slot is at or before `host.clock.now()` is refused before the decision is touched and before any request, saying the post went live and naming `arthur meta delete facebook <id>`. A test on the fake host's clock, one second before and at the slot, with the fake Graph API seeing no request when refused. The test fails on main.
- `unschedule` refuses a `state.id` that is not `<project Page id>_<digits>`, with the check `remove()` uses, before the decision and any request. A test.
- Publish or schedule of a scheduled draft whose slot has passed is refused with the same words. A test.
- `delete facebook <id>` of a post that is a draft's scheduled Facebook post resets that draft, so it can be edited or dropped again. A test.
- `packages/marketing-meta/docs/commands/meta.md` says all of it.
- The line budget raise in `test/structure.test.ts` is recorded in this ticket's Decisions.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/meta-writes.ts`
- `packages/marketing-meta/test/meta-writes.test.ts`
- `packages/marketing-meta/docs/commands/meta.md`
- `test/structure.test.ts` (the raise)

Out:
- Reading Meta's `scheduled_posts` to correct states.
- Instagram's slots (roadmap 124, AR0782).

## Decisions

- 2026-12-15: Source: audit spec/quality/2026-12-15.md
- 2026-12-15: Source: F1 of AR0785
- 2026-12-16: Ticket approved by the owner: AR0794, unschedule refused once a post went live, the Page checked, the draft freed on delete; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D825)
- 2026-12-16: Run AR0794 on the Fable model with no budget limit (--budget 0); the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D826)
- 2026-12-16: marketing-meta's line budget in test/structure.test.ts raised from 1190 to 1209: the slot, Page and at checks AR0794 adds to meta-writes.ts.
