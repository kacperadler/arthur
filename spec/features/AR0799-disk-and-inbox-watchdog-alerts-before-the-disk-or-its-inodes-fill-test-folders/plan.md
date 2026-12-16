# AR0799 - Plan

- Job: 2026-12-16-plan-8fe1d6e9
- Planned at: f62e8892476d2e4bfb79913f691e24e275d33ec4

## Approach
The plan has four tickets, built in order T1, then T2, then T3 and T4. Each lands on its own tip, and `npm run check`, `npm test` and `npm run mutate` pass on each. For the Done means about filling a filesystem, the plan follows Option 1 under "Not available directly".

**Why 2026-12-16 went silent (from `journalctl --user -u arthur`):**
- At 13:21:19 UTC (14:21 local) the journal shows `discord bot (unnamed): message 1582749465696141383 is not read: ENOSPC ... open '.../.arthur/events.delivered.tmp'`. After that line no handler error appears, only two `session: restart: done`.
- The cause is in `packages/core/src/events.ts`, in `drain`:
  - `keep(kept, next.seq)` threw (it writes `events.delivered.tmp`).
  - `delivering = false` was never reached, so every later `drain` returned at once.
  - From then on no plugin in `arthur run` got any event. Owner messages were logged but never reached the inbox, and the `Restarted.` notices and every other notice never left.
  - Phone commands still worked, because they are routed directly, not through events.

**Why manage's 03:00 prune did not help:**
- It ran every night and worked: `removed 87 temporary folders` on 12-16 at 02:00 UTC, 298 to 307 on other nights.
- It only removes `arthur-*` folders changed more than a day before. The three big folders were made at 13:08 and the inodes were full within minutes.
- It also kept `/tmp/arthur-test-MNrAbc` for days, `EACCES` each night, because a read-only folder inside it blocks `rmSync`.
- The disk floor (`keepFree.disk: "20G"` in the live config) measures bytes, never inodes.

**T1 - no Discord message lost (part c).**
- Core, `events.ts`:
  - `drain` always resets `delivering` (try/finally).
  - A failed `keep` is one stderr line and no throw. The event was logged and delivered; the kept number catches up at the next successful keep, and a crash before that delivers again, as today.
- Discord, `receive.ts`:
  - A plain message is emitted first and only then marked heard in `seen.json`. A `seen.json` write that fails is logged and the message still counts as delivered.
  - A message whose emit fails (the log cannot be written) is kept in an in-memory queue. It is tried again, in order, before the next message.
  - The owner gets one line in that channel, sent directly over REST with no file written: `Arthur could not save your message: <error>; it goes to the coordinator with your next message`.
  - A phone command is still marked heard before it runs, so it never runs twice.
- Discord, `discord.ts`: a reply or notice whose outbox file cannot be written is sent directly over REST, with one stderr line.
- New provided name `channel.alert` (discord): a text sent at once over REST to the main bot's main channel. No outbox file, no event, and silent mode does not hold it. T3 and T4 use it.

**T2 - test folders always removed (part b).**
- The test kit (`test-env.ts`):
  - Names its root `arthur-test-<pid>-XXXXXX`.
  - In the runner process only (no `NODE_TEST_CONTEXT`), before it makes its own root, it removes every `arthur-test-<pid>-*` in `tmpdir()` whose pid is gone. Read-only folders inside are made writable first.
  - So a run killed by SIGKILL is cleaned up by the next `npm test`. A failed run already removes its own root at exit.
- Manage, `cleanup.ts` (`removeTemporary`):
  - Removes a kit folder whose pid is gone at any age.
  - Keeps any folder a running process uses: its cwd is under it, or its command line or environment names it.
  - Makes read-only folders writable and tries again instead of keeping them.
  - New provided name `disk.reclaim`: runs that same removal now and answers one line (how many folders it removed).
- Left alone: mutate and a killed mutant's folder (AR0798), and leftover processes (AR0742, AR0732).

**T3 - watch the disk (part a), in `resources`.**
- New `disk-watch.ts`, every 60 s in `arthur run`:
  - Runs `df -Pk` and `df -Pi` on the paths local jobs write: home, each `resources.disk` path, and `tmpdir()`.
  - 60 s rather than 15 minutes: the 12-16 fill went from 85% to 100% of inodes in about 3 minutes.
- Per filesystem and per kind (space, file slots), one `channel.alert`:
  - when use reaches 85%;
  - again at 95%;
  - once when it is back under 80%;
  - the same alert at most once an hour.
- Before a rising alert:
  - It calls `disk.reclaim` and measures again.
  - It measures the largest consumers with `du`, each cut after 30 s: `arthur-*` folders in the temp folder, the jobs' worktree folders, `<home>/jobs`, Docker's data root.
- The text says what fills, how much is free, the consumers, what was removed and how much that freed, and what to run: `arthur prune --all`, `arthur docker sweep`.
- Left alone: other machines' disks and `keepFree.disk`.

**T4 - the owner always knows Arthur is alive (part d).**
- New `orchestration/src/watchdog.ts`, every 60 s in `arthur run`. It reads the event log directly, so a stuck event stream cannot hide anything from it.
- A message counts as stuck when:
  - it is a `message-received` event from the last 24 hours, logged more than 5 minutes ago;
  - and it is in no session's `inbox/queued|turn|answered`.
- Retry: when such a message is not in `received/` either, it goes through the inbox's own message-received path again.
- A reply counts as stuck when a session's `outbox/*.json` is older than 5 minutes.
- Other plugins answer the new name `messages.stuck` with their own lines. Discord answers for its queued unsaved messages and its outbox slices waiting over 5 minutes, and retries both when asked.
- The watchdog collects those lines with its own:
  - On the first stuck line, one `channel.alert`: `Arthur is stuck: 3 messages from you not delivered since 14:21, cause: ENOSPC ...`. It adds how many replies silent mode holds, when silent is on.
  - At most once an hour while it stays stuck.
  - `Arthur works again: ...` once everything is clear.
- `/jobs` (core) adds the `messages.stuck` lines.
- `/restart` (session) names them, and while any line exists it also ends `arthur run` under its service. That is the same path the restart-guard already uses, with today's refusals kept.
- `/silent` answers name how many replies it holds since it went on, and so does its end notice.
- Silent mode already never holds a reply whose turn had an owner message: `held` in `inbox.ts` sends any reply with `channels`. That stays as it is.
- Left alone: Telegram, and no automatic restart of `arthur run` (see Open questions).

All of core, discord, manage, orchestration and resources sit exactly at their line budgets (measured with `test/structure.ts`: 7697, 983, 1477, 3350, 661); session is at 1040 of 1049. Each ticket raises its packages' budgets, and the raise shows in its outcome.md.

## Not available directly
- **Done means "A test fills a temporary filesystem past 85%".** Filling a real filesystem needs a small mount, and the test user cannot make one here. `unshare -rm ... mount -t tmpfs` answers `unshare: cannot open /proc/self/uid_map: Permission denied`, and `/proc/sys/kernel/apparmor_restrict_unprivileged_userns` is `1`. `/dev/full` gives ENOSPC on writes (checked in Node), but it has no `df` percentage.
  - Option 1: a fake `df` on PATH answering `-Pk` and `-Pi` at 86%, as `packages/resources/test/disk.test.ts` already does. Cost: low. Risk: no real filesystem is filled; the parsing is held by real `df -Pi` output shapes.
  - Option 2: a tmpfs in an unprivileged user namespace, skipped where refused. Cost: medium. Risk: it is skipped on this server, so it proves nothing here.
  - Option 3: fill `/dev/shm` past 85%. Cost: low. Risk: it is shared by every process on the machine, and a test must never use a production resource.
  - Recommendation: Option 1.

## Files
- `packages/core/src/events.ts` (T1): `drain` try/finally; a `keep` failure logged, not thrown.
- `packages/core/test/events.test.ts` (T1): `events.delivered.tmp` as a symlink to `/dev/full` on a following bus.
- `packages/discord/src/receive.ts` (T1, T4):
  - T1: emit before `keep`; the queue of unsaved messages, retried in order; the direct line to the owner.
  - T4: its `messages.stuck` lines.
- `packages/discord/src/discord.ts` (T1, T4):
  - T1: the REST fallback when `enqueue` throws; `host.provide("channel.alert", ...)`.
  - T4: `host.provide("messages.stuck", ...)`.
- `packages/discord/src/outbox.ts` (T4): `waiting()`, the oldest queued slice and its last error.
- `packages/discord/test/discord.test.ts`:
  - T1: the test at line 90, "cannot be kept as heard ... dropped", is replaced (its contract changes); new tests for ENOSPC and `channel.alert`.
  - T4: `messages.stuck`.
- `packages/discord/docs/discord.md` (T1, T4): "Receiving" line 42, "Sending", `channel.alert`, the stuck lines.
- `packages/core/src/test-env.ts` (T2): the root name with its pid; the runner's removal of dead runs' roots.
- `packages/core/src/testing.ts` (T2): the header comment.
- `packages/core/test/testing.test.ts` (T2): a failed run and a killed run, then no `arthur-test-*` left.
- `packages/manage/src/cleanup.ts` (T2): the in-use check, the dead-pid rule, the chmod retry, `reclaim`.
- `packages/manage/src/manage.ts` (T2): `host.provide("disk.reclaim", ...)`.
- `packages/manage/test/cleanup.test.ts` (T2): the "locked" case at line 155 now removed, not kept; new cases for dead pid, live pid and in-use.
- `packages/manage/docs/manage.md` (T2): "The daily prune", item 2.
- `packages/resources/src/disk-watch.ts` (T3, new): the measure, the levels, the alert, `du` of the consumers.
- `packages/resources/src/resources.ts` (T3): starts and stops the watch.
- `packages/resources/test/disk-watch.test.ts` (T3, new): its own fake `df`.
- `packages/resources/docs/resources.md` (T3): a "Disk watch" section.
- `packages/orchestration/src/watchdog.ts` (T4, new).
- `packages/orchestration/src/inbox.ts` (T4): the message-received body as `take(event)` returned by `inbox()`; `seen` exported.
- `packages/orchestration/src/orchestration.ts` (T4): wire, start and stop the watchdog; `host.provide("messages.stuck", ...)`.
- `packages/orchestration/src/silent-end.ts` (T4): `heldSince(sessions, since)`; the count in `meanwhile`'s callers' texts.
- `packages/orchestration/src/silent.ts` (T4): the held count in the `on`, `ask` and `off` answers.
- `packages/orchestration/test/watchdog.test.ts` (T4, new).
- `packages/orchestration/test/silent.test.ts` (T4): the test at line 138 gains the held count.
- `packages/orchestration/docs/commands/coordinator.md`, `silent.md` (T4).
- `packages/core/src/host.ts`, `core-commands.ts`, `job-commands.ts` (T4): `stuck` collected from `messages.stuck`, appended to the `/jobs` reply; a throwing answer is one line naming its plugin.
- `packages/core/test/commands.test.ts` (T4); `packages/core/docs/commands/jobs.md` (T4).
- `packages/session/src/restart-command.ts` (T4): the stuck lines in the reply, and `run` when they exist.
- `packages/session/test/restart-command.test.ts`, `packages/session/docs/commands/restart.md` (T4).
- `docs/plugin-api.md`:
  - T1: `channel.alert` in the provider table and in "Changes since entry 51".
  - T2: `disk.reclaim`, same two places.
  - T4: `messages.stuck`, same two places.
- `test/structure.test.ts`: each ticket's budget raises.
- `CHANGELOG.md`: one entry per ticket.

## Risks
- **An event delivered twice after a failed `keep`** (T1): only if `arthur run` crashes before the next good keep. That is the same guarantee as a crash today, and much better than delivery stopping.
- **Emitting before marking a message heard** (T1) could give a duplicate if `arthur run` crashes in the microseconds between the two. Commands keep the old order, so they never run twice.
- **The kit's runner removing another run's root** (T2): only for a pid that is gone, and a job's sandbox shares the pid namespace (Landlock, `job-sandbox.ts`, no `unshare`). A reused pid only keeps a folder, which manage removes later.
  - Removing a leftover of 1.7 million inodes at runner start takes minutes, once.
  - AR0798 changes mutate (`test/mutate.ts`) and may touch the kit too [INFERENCE: its plan is not written]. Land T2 after AR0798 or rebase it.
- **The in-use check** reads `/proc/*/cwd`, `cmdline` and `environ` of the user's own processes. Without `/proc` (macOS), only the age and pid rules apply.
- **`du` over a huge folder** (T3) is cut after 30 s and says "not measured"; the alert is never held back for it.
- **The watchdog's cost and accuracy** (T4):
  - It reads the whole log once a minute, as the inbox's `resolve` already does per message.
  - Its 24-hour window is under `answered/`'s 7-day keep (`KEEP_MS`, `inbox-extension.ts:31`), so a delivered message is never retried.
  - A message waiting in `queued/` because the coordinator is busy does not count as stuck.
- **Ending `arthur run`** while running jobs exist is still refused, as today. Jobs survive an `arthur run` restart (their own systemd scopes, `job-scope.ts:62`) [INFERENCE: not run].

## How to test
- **"Fills a temporary filesystem past 85% and sees the alert"** (T3):
  - `disk-watch.test.ts` with a fake `df` at 86% file slots, with a fake `disk.reclaim` and a fake `channel.alert` on the fake host.
  - One alert naming file slots, free, the consumers and the removed line.
  - 87%: nothing. 95%: the second alert. 79%: back under 80%. A rise again within the hour: nothing; after `setNow` +1 h: the alert again.
- **"A failed or killed test run leaves no `/tmp/arthur-test-*`"** (T2):
  - `testing.test.ts` spawns `node --import <kit> -e 'process.kill(process.pid,"SIGKILL")'` with TMPDIR set to a temporary folder, and sees its root left.
  - Then `node --import <kit> --test <failing file>` with the same TMPDIR exits 1.
  - Then no `arthur-test-*` is left in that folder.
  - Plus the new `cleanup.test.ts` cases.
- **"One message write fails with ENOSPC; the next is delivered once there is room"** (T1):
  - `events.test.ts`: `events.delivered.tmp` as a symlink to `/dev/full`. Two emits are both delivered; after the link is removed the kept number is right.
  - `discord.test.ts`: `events.jsonl` as a symlink to `/dev/full`. The fake Discord gets the direct line; after the link is removed, the next message delivers both, in order.
- **"The watchdog's Discord notice when an owner message is not delivered within 5 minutes"** (T4):
  - `watchdog.test.ts`: a `message-received` whose `inbox/received` write fails (`received` made a file). `setNow` +5 min +1 ms.
  - The fake `channel.alert` gets `Arthur is stuck: 1 message from you not delivered since ...` with the error.
  - After the blocker is removed, the retry delivers it and `Arthur works again` follows.
  - The T1 discord test shows `channel.alert` posts to the fake Discord at once.
- **"A reply to the owner's message is sent while silent mode is on"**: already held.
  - `silent.test.ts:138` passed here.
  - `silent.test.ts:348` (through the coordinator) is skipped in this checkout (Unix socket refused).
  - T4 adds the held count to the test at line 138.
- **`npm run check`, `npm test`, `npm run mutate` on each tip**: each worker runs all three before review. Not run in this checkout.

## Open questions
- `/restart` when Arthur is stuck: should it end `arthur run` even while jobs run? Today's rule refuses and points to `/stopall`, so the owner needs no SSH but loses his running jobs. The plan keeps today's refusal.
- Should the watchdog restart `arthur run` by itself after a set time stuck? The plan does not: retries only, and the restart stays the owner's `/restart`.
- Telegram: should it get `channel.alert`, `messages.stuck` and the same failed-write handling? The plan leaves Telegram as it is.
- The disk watch covers this server (`local`) only. Should other machines get it too? That needs the `machines` plugin's check script to run `df -Pi` as well.