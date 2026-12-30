# AR0884 - Outcome

- Merged: 2026-12-30, `5dd2d959`
- Branch: arthur/2026-12-29-worker-0c2c2b31
- Reviews: review-1.md PASS
- Cost: worker $15.14, reviews $1.32; review rounds 1

## What went in

- `packages/marketing-meta/src/draft-sending.ts`: new; holds a draft for one process at a time, refuses others by name, and turns what a killed send left into `unknown`.
- `packages/marketing-meta/src/draft-command.ts`: edit and drop hold the draft; `drafts` and `draft show` first print what a killed command left.
- `packages/marketing-meta/src/drafts.ts`: comments on `publishing` and `draft.lock` say what they now mean.
- `packages/marketing-meta/src/instagram-slots.ts`: the timer holds a due slot's draft, leaves live sends alone and tells of killed ones on either network.
- `packages/marketing-meta/src/marketing-meta.ts`: the comment on overlapping sweeps names the hold.
- `packages/marketing-meta/src/meta-command.ts`: awaits the draft commands.
- `packages/marketing-meta/src/meta-delete.ts`: refuses to delete a post whose draft is being sent.
- `packages/marketing-meta/src/meta-facebook.ts`: keeps a reel's video id in the draft while it is `publishing`.
- `packages/marketing-meta/src/meta-writes.ts`: publish, schedule and unschedule hold the draft; each network sent to is marked before the first request, and Instagram is restored when Facebook refuses.
- `packages/marketing-meta/docs/commands/meta.md`: "Drafts", "Writing", the Instagram verbs and the exit codes describe all this.
- `packages/marketing-meta/test/draft-sending.test.ts`: new; sends in flight, a live and a killed process, the timer beside them, and deletes.
- `packages/marketing-meta/test/draft-command.test.ts`: the refusal table covers an `unknown` Instagram state; `publishing` moved to the new file.
- `packages/marketing-meta/test/fake-graph.ts`: a route can hold its answer back (`after`), and open connections close at a test's end.
- `packages/marketing-meta/test/instagram-writes.test.ts`: the unschedule and timer race uses the real timer; the notice wording is updated.
- `packages/marketing-meta/test/meta-reels.test.ts`: pins that the copy of a sent video is closed.
- `spec/roadmap.md`: entries 123, 124 and 134 name the `publishing` state and `send.lock`.
- `spec/features/AR0884-a-draft-being-published-on-facebook-or-instagram-still-counts-as-a-plain-draft/findings.md`: new; F1.
- `test/structure.test.ts`: marketing-meta's line budget is 3800.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2536/2609 passed.

## Left open

- Deferred (client summary): F1. A lock left by a killed process counts as held while an unrelated process has its pid
