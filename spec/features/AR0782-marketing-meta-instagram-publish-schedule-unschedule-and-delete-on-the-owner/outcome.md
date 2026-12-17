# AR0782 - Outcome

- Merged: 2026-12-17, `7faad1ab`
- Branch: arthur/2026-12-16-worker-83a078ac
- Reviews: review-1.md PASS
- Cost: worker $22.91, reviews $0.76; review rounds 1

## What went in

- `packages/marketing-meta/src/instagram-post.ts`: the pre-decision Instagram refusals, the post steps (temporary photo, its URL, container with `alt_text`, status reads, publish, permalink), and the IG Media owner/permalink read.
- `packages/marketing-meta/src/instagram-slots.ts`: the slot sweeper: takes a due slot under the draft's lock as `publishing`, publishes it, retries throttles each minute, marks `missed` after 30 minutes, `unknown` for a stale `publishing`, and sends the coordinator messages and notices.
- `packages/marketing-meta/src/meta-delete.ts`: `delete facebook|instagram <post id>`; Instagram reads the post's owner before the DELETE; frees the draft that published the post.
- `packages/marketing-meta/src/meta-at.ts`: the `--at` parser, moved out of `meta-writes.ts`.
- `packages/marketing-meta/src/meta-writes.ts`: publish, schedule and unschedule for both networks on one key; only the networks not yet published go; Instagram slots kept with their hash; exports `gate` and `Done`.
- `packages/marketing-meta/src/drafts.ts`: `publishing` state, slot `key`, `lockDraft` and `setState`, which re-reads the draft under its lock.
- `packages/marketing-meta/src/graph-api.ts`: failures carry cause `unanswered` or `throttled`.
- `packages/marketing-meta/src/marketing-meta.ts`: `start()` sweeps the Instagram slots at once and each minute; `stop()` clears both timers.
- `packages/marketing-meta/src/meta-command.ts`: usage names `delete facebook|instagram`; `scheduled` lists Instagram slots; delete goes to `deleteCommand`.
- `packages/marketing-meta/src/draft-command.ts`: a `publishing` draft is neither edited nor dropped.
- `packages/marketing-meta/test/instagram-writes.test.ts`: Instagram publish, refusals, container states, limit, partial failure, masking, delete, schedule/unschedule, the races, and the timer's ends via the fake clock and mock timers.
- `packages/marketing-meta/test/fake-graph.ts`: Instagram write routes, a container status sequence, another account's media.
- `packages/marketing-meta/test/marketing-meta-shapes.json`: entry 124's shapes and sources, read 2026-12-16.
- `packages/marketing-meta/test/fake-shapes.test.ts`: calls each new route.
- `packages/marketing-meta/test/meta-writes.test.ts`: expectations for Instagram going with Facebook; the no-picture refusal; the month-13 `--at` row.
- `packages/marketing-meta/test/draft-command.test.ts`: `publishing` refusal row; a `missed` draft is edited.
- `packages/marketing-meta/test/meta-command.test.ts`: usage names Instagram delete; the 300-character cut of a failing line.
- `packages/marketing-meta/test/meta-token.test.ts`: the token check repeats once a day, not sooner.
- `packages/marketing-meta/docs/commands/meta.md`: Instagram writes, slots, refusals, states and exit codes.
- `packages/marketing-meta/docs/marketing-meta.md`: entry 124 in the intro and the owner's smoke run for it.
- `test/structure.test.ts`: marketing-meta budget 1665 → 1935.
- `README.md`: the marketing-meta line names the Instagram writes.
- `arthur.config.example.ts`: the marketing-meta comment names the Instagram writes.
- `docs/architecture/core-and-plugins.mmd`: the marketing-meta node says Facebook and Instagram writes.
- `spec/features/AR0782-marketing-meta-instagram-publish-schedule-unschedule-and-delete-on-the-owner/findings.md`: F1 to F4.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2047/2119 passed.

## Left open

- Deferred (client summary): F1. The vision still says Instagram's writes come with roadmap 124
- Deferred (client summary): F2. Meta's media_publish page names 50 posts in 24 hours; the roadmap and the status doc say 100
- Deferred (client summary): F3. An Instagram slot rewritten by hand together with its key hash publishes at a time the owner never approved
- Deferred (client summary): F4. README and the example config still say ads come with 125 to 129
- Deferred (client summary): F5. if two `arthur run` processes sweep at once, one marks the other's live `publishing` slot `unknown` and tells the owner "Arthur stopped while it was publishing it"
- Deferred (client summary): F6. the temporary Page photo is never deleted
