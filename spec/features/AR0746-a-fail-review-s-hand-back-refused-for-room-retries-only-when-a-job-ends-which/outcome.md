# AR0746 - Outcome

- Merged: 2026-12-28, `0c663b26`
- Branch: arthur/2026-12-28-worker-2bc224b7
- Reviews: review-1.md PASS
- Cost: worker $1.93, reviews $1.06; review rounds 1

## What went in

- docs/plugin-api.md: lists the `room-back` event (`machine`, from resources) and its AR0746 change entry, beside main's AR0882 entry.
- packages/delivery/docs/commands/review.md: "Hand-back" says a kept step is also tried again on `room-back`, with no run's end needed.
- packages/delivery/src/delivery.ts: subscribes the hand-back to `room-back`.
- packages/delivery/src/hand-back.ts: `retry()` queues the kept steps; the top comment and type comment say when a step is tried again.
- packages/delivery/test/hand-back.test.ts: tests that a refused continue and review start on `room-back`, and that a step run on a run's end is not run again.
- packages/resources/docs/resources.md: "Room again" says `room-back` is emitted once per message and what delivery does with it.
- packages/resources/src/room.ts: emits `room-back` `{ machine }` right after the "has room again" message.
- packages/resources/test/room.test.ts: asserts one `room-back` per room message and none otherwise, for a machines round and the `local` check.
- spec/roadmap.md: entry 34's Done means names `room-back` and the hand-back retry.
- spec/features/AR0746-a-fail-review-s-hand-back-refused-for-room-retries-only-when-a-job-ends-which/findings.md: new, with F1.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2494/2567 passed.

## Left open

- Deferred (client summary): F1. A hand-back refused at a ticket's cap waits forever and tells nobody
