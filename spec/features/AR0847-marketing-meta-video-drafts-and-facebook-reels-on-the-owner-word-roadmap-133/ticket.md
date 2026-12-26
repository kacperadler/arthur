# AR0847 - marketing-meta: video drafts, and Facebook Reels on the owner word (roadmap 133)

```json
{
  "id": "AR0847",
  "title": "marketing-meta: video drafts, and Facebook Reels on the owner word (roadmap 133)",
  "date": "2026-12-21"
}
```

## Description

Roadmap entry 133: a draft may be a short vertical video with its cover, and goes on the project's Facebook Page as a Reel, published, scheduled, unscheduled or deleted only on the owner's recorded decision over the exact video and text, as roadmap 123's posts. The owner no longer uploads each Reel by hand.

## Goal

Roadmap 133 in `spec/roadmap.md` (the AR0791 plan, Approach: Meta's side, and Drafts, the key, the writes), word for word: what it Delivers and its Done means are this ticket's.

- Kind: feat

## Done means

- Roadmap 133's Delivers, built, and each edge case of its Done means tested against the fake host and the plugin's fake Graph and Marketing APIs, the shapes file gaining each route it calls, each read from Meta's reference pages with the date.
- Every write refused without the owner's own decision over the draft's key; a draft marked `--ai` says so on Meta.
- The docs describe the new commands and the owner's smoke run.
- No money moves in any test, and the worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- The plugin's line budget in `test/structure.test.ts`, its raise recorded below (roadmap 133 gives no figure: the measured size, said in the outcome).

Out:
- Instagram Reels (roadmap 134, AR0848) and Stories (roadmap 135, AR0849).

## Decisions
- 2026-12-25: Ticket approved by the owner: AR0847, video drafts and Facebook Reels (roadmap 133), budget $16.60; the owner: "AR-D906 yes" (AR-D906)
- 2026-12-26: marketing-meta's line budget in `test/structure.test.ts` goes from 3248 (with AR0870) to 3652, 404 more: the measured size of the reel draft and its checks, the upload client, the Reel's publish, processing, link and owner check, and the reel branches of publish, schedule, unschedule and delete. The Facebook writes moved from `meta-writes.ts` to `meta-facebook.ts`, which keeps `meta-writes.ts` out of the red zone.
- 2026-12-26: after review 1 and the merge of AR0872, marketing-meta's line budget in `test/structure.test.ts` is 3683, from 3264 on main: 404 for the reel work and 15 to clean up after a failed copy, write or upload (it replaces the 3652 above). reels-editor's goes from 863 to 864, 1 more: the line `arthur reel render` prints gained `--networks <nets>` and passes 160 characters.
- 2026-12-26: Merge AR0847 (video drafts and Facebook Reels) into main; the owner: "AR-D948 yes" (AR-D948)
