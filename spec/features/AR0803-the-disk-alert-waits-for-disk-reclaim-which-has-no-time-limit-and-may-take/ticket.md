# AR0803 - The disk alert waits for disk.reclaim, which has no time limit and may take minutes

```json
{
  "id": "AR0803",
  "title": "The disk alert waits for disk.reclaim, which has no time limit and may take minutes",
  "date": "2026-12-17"
}
```

## Description

When the disk or its file slots cross 85% or 95%, the disk watch first asks every `disk.reclaim` provider to free space, and only then sends the alert. A reclaim that takes minutes, or hangs, holds the owner's alert back for that long, or for good. After this change the alert goes out within a bounded time whatever the reclaim does.

## Goal

Finding F1 of AR0799 (review 2026-12-17-review-d55abc14): `packages/resources/src/disk-watch.ts:124` awaits `reclaim(host)` with no time limit before the alert is built and sent (`:126` on). The code's own comment says reclaiming a million file slots takes minutes. The df and du calls after it are cut at 10 s and 30 s; the reclaim is the one step that is not. On 2026-12-16 the disk ran out of file slots; that is the case where the alert matters most and the reclaim takes longest.

- Kind: fix

## Done means

- A reclaim that has not answered within a time limit (60 s) no longer holds the alert: the alert goes with `what that freed not measured: reclaim still running after 60 s`, the level is recorded, and the reclaim is left to finish on its own. A test in `packages/resources/test/disk-watch.test.ts` with a `disk.reclaim` provider that never answers checks that the alert is sent; it fails on main (the alert never goes) and passes after the change.
- A reclaim that answers within the limit behaves as today (the freed space measured by the second df); the existing tests pass unchanged.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/resources/src/disk-watch.ts`: a time limit on the awaited reclaim.
- `packages/resources/test/disk-watch.test.ts`: the test above.
- `packages/resources/docs/resources.md` (lines 75 and 85): the reclaim's time limit and the line the alert then carries.

Out:
- What `disk.reclaim` providers do and how long they take (AR0799's test-folder part).
- The order alert-after-reclaim stays, as the approved AR0799 plan sets it; only its wait is bounded.

## Decisions

- 2026-12-17: Source: finding F1 of AR0799's review, filed by the coordinator.
- 2026-12-17: AR0803 approved: the disk alert waits at most 60 s for the cleanup before it; budget $10.48; the owner: "AR-D858 1" (AR-D858)
- 2026-12-17: Line budget raise: resources 830->840 (+10); the package sat at its budget on main, and the 60 s limit and the guard against a second reclaim add 10 lines to `disk-watch.ts` (172 lines, green).
