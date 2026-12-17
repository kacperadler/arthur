# AR0802 - Outcome

- Merged: 2026-12-17, `e20782d5`
- Branch: arthur/2026-12-17-worker-6bcb8cf8
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $11.12, reviews $1.66; review rounds 2

## What went in

- packages/marketing-meta/src/meta-post.ts: new; finds the Page post behind a recorded Facebook id. It looks up the scheduled post holding a photo (paged, at most 10 pages, own-Page ids only; a read that can't reach the end is refused), reads a post's photo ids, and returns the post to delete, or none when Meta no longer holds it.
- packages/marketing-meta/src/meta-writes.ts: schedule records the post holding a scheduled photo instead of the bare photo id. Unschedule accepts a bare photo id, looks up or reads the post after the decision, and frees the draft with nothing sent when the post is gone. The went-live refusal names the post-id form for a bare id. The header comment names the kept photo id in the unschedule key.
- packages/marketing-meta/src/meta-delete.ts: delete facebook also resets a draft that kept the deleted post's bare photo id. It reads the post's photos after the decision and before the DELETE, and only when such a draft exists.
- packages/marketing-meta/src/graph-api.ts: marks Meta's error 100/33 with cause `missing`.
- packages/marketing-meta/test/fake-graph.ts: new `bareSchedule` option (a scheduled photo answered with `{ id }` only, its post queued with attachments), a `SCHEDULED` id, a `GET /<page>_<post>` route, and scheduled_posts paged by cursor.
- packages/marketing-meta/test/fake-shapes.test.ts: covers page-photos-scheduled, page-post, and scheduled_posts with attachments over two pages.
- packages/marketing-meta/test/marketing-meta-shapes.json: records those shapes and the story-attachment sources, read 2026-12-17.
- packages/marketing-meta/test/meta-writes.test.ts: AR0802 tests:
- packages/marketing-meta/docs/commands/meta.md: the key line names the post id or the kept photo id. Schedule, unschedule and delete describe the recorded id, the lookup, the gone case and the unfinished-read refusal.
- packages/orchestration/docs/commands/decision.md: the `outside` key note names the photo id a scheduled photo kept (AR0802).
- spec/roadmap.md: entry 123's unschedule key may name the photo id a scheduled photo kept (AR0802).
- test/structure.test.ts: marketing-meta line budget 1951 to 2014.
- spec/features/AR0802-marketing-meta-a-scheduled-facebook-photo-post-keeps-a-bare-id-so-unschedule/findings.md: new; F1 says unschedule's "post gone" signals can also mean something else, including the second-post risk and the live-Page check.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2069/2141 passed.

## Left open

- Deferred (client summary): F1. Unschedule's "the post is gone" rests on two signals that can also mean something else
