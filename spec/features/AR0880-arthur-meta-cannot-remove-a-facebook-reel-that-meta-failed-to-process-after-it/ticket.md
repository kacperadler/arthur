# AR0880 - arthur meta cannot remove a Facebook Reel that Meta failed to process after it was sent

```json
{
  "id": "AR0880",
  "title": "arthur meta cannot remove a Facebook Reel that Meta failed to process after it was sent",
  "date": "2026-12-26"
}
```

## Description

When Meta takes a Facebook Reel and then fails to process it, Arthur keeps only an error line, so the owner has to remove what is left in the Facebook app. After this ticket Arthur keeps the reel's video id and can delete it on the owner's word.

## Goal

A reel Arthur sent can be removed by Arthur, whatever state Meta left it in. Evidence, from review 2 of AR0847 at `2cbeb934`:

- `packages/marketing-meta/src/meta-facebook.ts:62`: `failure(write, "facebook", error)` gets no `id` when the processing fails after the finish call, so the draft is `failed` and only its error line names the video. In the review's probe, on the fake Graph API, a reel scheduled with `video_state=SCHEDULED` and then answered `video_status: error` could not be removed: `delete facebook <video id>` said "is not a post id" and `unschedule` said "not scheduled".
- `packages/marketing-meta/src/marketing-meta.ts:60`: an `uploadUrl` without a version path passes the load check, so uploads would go to `/video-upload//<id>` (read from the code, not run).

- Kind: fix

## Done means

- A reel that fails Meta's processing after the finish call keeps its video id on the draft's `failed` state, and `arthur meta delete facebook <video id>` removes it on the owner's recorded decision, after the same Page owner check as any reel. A test fails before the change.
- A reel that failed before Meta gave it a video id is recorded as today; a test.
- An `uploadUrl` without a version path is refused at load, the line naming the option; a test.
- `packages/marketing-meta/docs/commands/meta.md` says what `delete` takes for a failed reel.
- The worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/meta-facebook.ts`, `meta-delete.ts`, `drafts.ts`
- `packages/marketing-meta/src/marketing-meta.ts` or `meta-options.ts`: the `uploadUrl` check
- `packages/marketing-meta/test/meta-reels.test.ts`, `marketing-meta.test.ts`
- `packages/marketing-meta/docs/commands/meta.md`

Out:
- Instagram Reels (AR0848) and Stories (AR0849).
- A draft edited or dropped while it is being published (F1 of AR0847).

## Decisions
- 2026-12-28: Ticket approved by the owner: AR0880, a reel Meta failed to process can be deleted, budget $9.87; the owner: "AR-D953 yes" (AR-D953)
