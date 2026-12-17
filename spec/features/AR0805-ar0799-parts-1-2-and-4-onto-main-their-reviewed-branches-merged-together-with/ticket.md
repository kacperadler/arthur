# AR0805 - AR0799 parts 1, 2 and 4 onto main: their reviewed branches merged together, with the two pieces that needed part 1

```json
{
  "id": "AR0805",
  "title": "AR0799 parts 1, 2 and 4 onto main: their reviewed branches merged together, with the two pieces that needed part 1",
  "date": "2026-12-17"
}
```

## Description

AR0799 (the disk and inbox watchdog, plan approved AR-D848) was built in four parts, each on its own worker branch of that one ticket. Part 3 (the disk watch) merged and moved AR0799 to `merged`, a final status, so the review and merge of the other three branches are now refused (`arthur review: refused by delivery: AR0799 is merged`). This ticket carries those branches onto main under a ticket that can still be reviewed: no Discord message lost (part 1), test folders always removed (part 2), the watchdog for a stuck inbox or outbox (part 4), and the two pieces of AR0799's plan that could only be built once part 1 and part 4 meet.

## Goal

Finish AR0799 as its approved plan (`spec/features/AR0799-disk-and-inbox-watchdog-alerts-before-the-disk-or-its-inodes-fill-test-folders/plan.md`) says. The branches, each already checked:
- Part 1, `arthur/2026-12-16-worker-98853571` at 5979a590: review PASS at 11e1f2f; since then only two merges of main (645050ee, 5979a590).
- Part 2, `arthur/2026-12-16-worker-f56fbad7` at ed9f6bd0: review FAIL (review-2 of AR0799) for one stale comment, fixed in 4b272db5; then merges of main.
- Part 4, `arthur/2026-12-17-worker-962969cf` at 20c7685c: review PASS at 20c7685 (if it merged on its own before this worker starts, leave it out).

- Kind: feat

## Done means

- The worker's branch merges each of the branches above that main does not hold yet, resolving `test/structure.test.ts` (every line main has, plus the recorded raises: core 7713 with parts 1 and 4, discord 1062, orchestration 3476, core/testing 461, manage 1556) and `docs/plugin-api.md` (both sides kept).
- The two pieces left for after part 1: discord's `receive.ts` answers `messages.stuck` for part 1's in-memory queue of messages the event log could not take, and retries it, with a test that fails without it; the `channel.alert` row of `docs/plugin-api.md` names orchestration's watchdog and resources' disk watch as callers.
- With all of it in, an alert of the watchdog or the disk watch reaches the owner through `channel.alert` (a test with the fake host, if none of the branches has one yet).
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- The files those branches change, as reviewed, plus `packages/discord/src/receive.ts`, its test, and `docs/plugin-api.md` for the two pieces.

Out:
- The disk alert's wait for `disk.reclaim`: AR0803.
- Why a ticket's second branch strands: AR0806.

## Decisions

- 2026-12-17: Source: AR0799's approved plan (AR-D848); filed by the coordinator after part 3's merge moved AR0799 to merged.
- 2026-12-17: AR0805 approved: one worker carries AR0799 parts 1, 2 and 4 onto main with the two pieces that needed part 1; budget $13.98; the owner: "AR-D860 1" (AR-D860)
- 2026-12-17: Line budgets as merged: core 7716 (main's 7700, part 1 +9, part 4 +7; the 7713 named above undercounted), discord 1081 (the 1062 named above, plus 19 for messages.stuck of unsaved messages and its retry), orchestration 3476, core/testing 461, manage 1556; recorded by the coordinator from the worker's report.
