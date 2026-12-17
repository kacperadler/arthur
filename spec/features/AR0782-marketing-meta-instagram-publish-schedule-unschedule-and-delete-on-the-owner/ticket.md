# AR0782 - marketing-meta: Instagram publish, schedule, unschedule and delete on the owner word (roadmap 124)

```json
{
  "id": "AR0782",
  "title": "marketing-meta: Instagram publish, schedule, unschedule and delete on the owner word (roadmap 124)",
  "date": "2026-12-14"
}
```

## Description

Roadmap entry 124: the Instagram side of AR0778's drafts and writes. A project's agent publishes, schedules, unschedules and deletes a draft's Instagram post, each only on the owner's own recorded `outside` decision for that exact key, as AR0778 does for Facebook. The owner then sees his posts go to Instagram as well as to his Page.

## Goal

Roadmap 124 in `spec/roadmap.md` (the AR0770 plan, Approach), word for word: what it Delivers and its Done means are this ticket's. Arthur exposes nothing: the picture reaches Meta as an unpublished temporary Page photo whose own Meta URL the Instagram container reads; Instagram's API has no scheduling, so the plugin keeps the slot and publishes it when due.

- Kind: feat

## Done means

- Roadmap 124's Delivers, built, and each edge case of its Done means tested against the fake host (with its clock) and the fake Graph API, its shapes file gaining each route this entry calls, each Return Type read from Meta's reference pages with the date.
- A write that reaches Meta without the owner's own `outside` decision picking option 1 for its key, or a decision used twice, is refused before any request; tests for each.
- No token, the Page token or the temporary photo's URL included, is printed or logged in full; a test.
- `packages/marketing-meta/docs/commands/meta.md` and `docs/marketing-meta.md` describe the Instagram writes and the owner's smoke run.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- The plugin's line budget in `test/structure.test.ts`, its raise recorded below.

Out:
- Ads (roadmap 125 and after: AR0783, AR0784).

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0782, marketing-meta roadmap 124 (Instagram publish, schedule, unschedule, delete on his word); the owner: "AR-D796 1, AR-D797 1, AR-D798 1, AR-D799 1, AR-D800 1, AR-D801 1" (AR-D800)
- 2026-12-14: Run AR0782 on the Fable model with no budget limit (--budget 0); the owner: "AR-D796 1, AR-D797 1, AR-D798 1, AR-D799 1, AR-D800 1, AR-D801 1" (AR-D801)
- 2026-12-17: marketing-meta's line budget in test/structure.test.ts goes from 1665 to 1935 (+270) for roadmap 124's Instagram writes (post steps, the slot timer, Instagram's publish, schedule, unschedule and delete, the draft lock); `meta-delete.ts` and `meta-at.ts` split out of `meta-writes.ts`; recorded by the coordinator from the worker's report. AR0800's +16 (to 1681) is on another branch: whichever merges second sets the sum.
