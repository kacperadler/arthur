# AR0805 - Outcome

- Merged: 2026-12-17, `ab981c9c`
- Branch: arthur/2026-12-17-worker-b77dcb4b
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $5.10, reviews $1.08; review rounds 2

## What went in

- docs/plugin-api.md: lists `channel.alert`, `disk.reclaim` and `messages.stuck` under "Changes since entry 51". The `channel.alert` row names the watchdog and the disk watch as callers; the `messages.stuck` row includes discord's unsaved messages.
- packages/core/docs/commands/jobs.md: `/jobs` adds the `Stuck:` lines (part 4).
- packages/core/docs/commands/run.md: what a failed keep of the event log does (part 1).
- packages/core/src/cli.ts: passes the stuck lines to `/jobs` (part 4).
- packages/core/src/core-commands.ts: wires stuck into the job commands (part 4).
- packages/core/src/host.ts: `stuck` collects every plugin's `messages.stuck` (part 4).
- packages/core/src/job-commands.ts: `/jobs` appends the stuck lines (part 4).
- packages/core/src/events.ts: `drain` always resets `delivering`; a failed keep is one stderr line, not a throw (part 1).
- packages/core/src/test-env.ts: the kit names its root `arthur-test-<pid>-*` and removes the roots of runs that are gone (part 2).
- packages/core/src/testing.ts: header comment for the kit's root removal (part 2).
- packages/core/test/commands.test.ts: tests the stuck lines in setup order (part 4).
- packages/core/test/events.test.ts: tests that delivery keeps going after a failed keep (part 1).
- packages/core/test/job-records.test.ts: tests `/jobs` with stuck lines and through the CLI (part 4).
- packages/core/test/testing.test.ts: tests that a failed or killed run leaves no root (part 2).
- packages/discord/docs/discord.md: unsaved messages, their `messages.stuck` line and retry, the REST fallback and `channel.alert`.
- packages/discord/src/discord.ts: REST fallback, `channel.alert`, and `messages.stuck` giving each bot's unsaved lines before the outbox line.
- packages/discord/src/outbox.ts: `direct` sends and `waiting()` for stuck slices (parts 1 and 4).
- packages/discord/src/receive.ts: emits before marking heard; queues messages the event log did not take; `stuck(retry)` answers for that queue and retries it.
- packages/discord/test/commands.test.ts: a command still runs while a message waits for the log (part 1).
- packages/discord/test/discord.test.ts: ENOSPC, the fallback, `channel.alert`, the outbox's stuck lines, and the new test for unsaved messages: their lines, the retry, and their order beside an old outbox slice.
- packages/manage/docs/manage.md: the daily prune's rules for gone pids and closed folders (part 2).
- packages/manage/src/cleanup.ts: removes gone kit roots, keeps folders in use, opens closed folders; `reclaim` (part 2).
- packages/manage/src/manage.ts: provides `disk.reclaim` (part 2).
- packages/manage/test/cleanup.test.ts: tests dead pid, live pid, in use, and closed folders (part 2).
- packages/orchestration/docs/commands/coordinator.md: "The watchdog" section (part 4).
- packages/orchestration/docs/commands/silent.md: the held-reply count (part 4).
- packages/orchestration/src/inbox.ts: exposes `take` and `failure`; exports `seen` (part 4).
- packages/orchestration/src/orchestration.ts: wires the watchdog and `messages.stuck` (part 4).
- packages/orchestration/src/silent-end.ts: `heldSince` and the counts (part 4).
- packages/orchestration/src/silent.ts: the held count in its answers (part 4).
- packages/orchestration/src/watchdog.ts: the watchdog that alerts over `channel.alert` once a minute (part 4).
- packages/orchestration/test/silent.test.ts: tests the held count (part 4).
- packages/orchestration/test/watchdog.test.ts: tests the watchdog and its alerts on the fake host (part 4).
- packages/session/docs/commands/restart.md: `/restart` names the stuck lines and ends `arthur run` (part 4).
- packages/session/src/restart-command.ts: `/restart` acts on the stuck lines (part 4).
- packages/session/test/service.test.ts: tests `/restart` while something is stuck (part 4).
- spec/features/AR0799-disk-and-inbox-watchdog-alerts-before-the-disk-or-its-inodes-fill-test-folders/findings.md: main's F1 plus part 1's findings, now F2 and F3.
- spec/features/AR0805-ar0799-parts-1-2-and-4-onto-main-their-reviewed-branches-merged-together-with/findings.md: F1 (stale resources doc line) and F2 (AR0799's open findings).
- spec/roadmap.md: the AR0799 T4 line, now including the unsaved Discord messages.
- test/mutate.test.ts: tests that mutate names a TMPDIR it cannot remove (part 2).
- test/mutate.ts: mutate opens closed folders and goes on when one cannot be removed (part 2).
- test/structure.test.ts: budgets core 7716, core/testing 461, discord 1081, manage 1556, orchestration 3476.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2094/2166 passed.

## Left open

- Deferred (client summary): F1. resources' doc says the disk watch asks `collect("channel.alert")`; the code asks `collectEach`
- Deferred (client summary): F2. AR0799's two open findings from part 1 land under a ticket that is already merged
