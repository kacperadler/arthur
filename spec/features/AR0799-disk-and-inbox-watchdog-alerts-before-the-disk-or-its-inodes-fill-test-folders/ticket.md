# AR0799 - Disk and inbox watchdog: alerts before the disk or its inodes fill, test folders always removed, no Discord message lost, a stuck inbox or outbox told to the owner

```json
{
  "id": "AR0799",
  "title": "Disk and inbox watchdog: alerts before the disk or its inodes fill, test folders always removed, no Discord message lost, a stuck inbox or outbox told to the owner",
  "date": "2026-12-16"
}
```

## Description

On 2026-12-16 the server's root filesystem reached 100% of its inodes. The owner wrote to the coordinator on Discord for two hours and heard nothing, and he could not tell whether Arthur was working, stuck or silent. This ticket makes Arthur warn the owner before the disk or its inodes fill, makes every test run remove its own temporary folder, keeps a failed write from losing a Discord message or stopping the bridge, and adds a watchdog in `arthur run`, outside the coordinator's session, that tells the owner when his messages or Arthur's replies are stuck.

## Goal

Evidence, 2026-12-16 (the owner's account, and what the coordinator saw):
- `df -i /` reached 100% (5530 free of 8323072). Three `/tmp/arthur-test-*` folders held about 1.7 million inodes each, 1.68 million numbered draft folders made in 4 minutes; 148 more held about 2300 each. Nothing removed them, and nobody was told until jobs failed.
- From 14:21 the owner's Discord messages reached the event log but never the coordinator's inbox: the Discord bridge failed one write (`message ... is not read: ENOSPC ... events.delivered.tmp`) and stayed stuck after it. The coordinator's replies were held from 09:24 (silent mode). `/restart` and `/silent off` did not fix it; only a restart of the `arthur run` service at 16:45 did.
- The cause of the 1.7 million folders, the draft-number loop and a killed mutant's folder, is AR0798's, not this ticket's.
- Kind: feat
- Plan: yes

The owner's four parts (2026-12-16), each a candidate ticket of the plan:

a. **Watch the disk.** `df -h /` and `df -i /` (each filesystem Arthur's jobs write) checked at least every 15 minutes, idle or not. Past 85% of either, one Discord message to the owner: what fills (space or file slots), how much is free, the largest consumers (`/tmp/arthur-test-*`, worktrees, `.arthur/jobs`, Docker) and what to delete. Again at 95%, and once when back under 80%. The same alert at most once an hour. It goes out early, while there is room to write.

b. **Clean up after tests.** Every test and every `npm run mutate` run removes its own `/tmp/arthur-test-*` folder, also when it fails or a mutant is killed (with AR0742 and AR0732); a test that makes read-only folders makes them writable before cleanup. Folders older than 24 hours that no running process uses are removed without asking (check whether manage's 03:00 prune covers this and why it did not help on 2026-12-16). The alert says how many folders were removed and how many inodes that freed.

c. **Fail loudly.** A Discord message that cannot be saved or sent is logged and told to the owner as soon as it can be. It is never lost silently, and one failed write never stops the bridge: the next message retries and gets through once there is room.

d. **The owner always knows Arthur is alive.** `arthur run` checks every few minutes that each owner message reached the coordinator's inbox and that replies leave the outbox. A message waiting over 5 minutes, or a reply in `outbox/` or `held/` not sent, is told to him on Discord directly (`Arthur is stuck: 3 messages from you not delivered since 14:21, cause: ENOSPC`); it recovers where it can (retry, restart the bridge) and says when it works again. `/jobs` and `/restart` say when the bridge or the inbox is stuck; `/restart` also restarts `arthur run` when that is the stuck part (or a new phone command does), so the owner never needs SSH. Silent mode never holds a reply to the owner's own message, and `/silent` says how many replies it holds.

## Done means

- A test fills a temporary filesystem past 85% and sees the alert.
- A test shows a failed or killed test run leaves no `/tmp/arthur-test-*` folder.
- A test makes one message write fail with ENOSPC and shows the next message is delivered once there is room.
- A test shows the watchdog's Discord notice when an owner message is not delivered within 5 minutes.
- A test shows a reply to the owner's message is sent while silent mode is on.
- `npm run check`, `npm test` and `npm run mutate` pass on each tip.

## Scope

In: the planner names the files and the split into tickets; likely the core (inbox, outbox, the bridge's event delivery), `resources` (the disk check), `discord`, `orchestration` (silent mode, `/jobs`, `/restart`), `manage` (prune), and the test helpers that make `/tmp/arthur-test-*`.

Out:
- The draft-number loop's bound and mutate removing a killed mutant's folder: AR0798; link to it, do not duplicate it.
- Leftover processes of a mutant's run: AR0742, AR0732.

## Decisions

- 2026-12-16: Plan approved by the owner: plan.md at 80b66069; the owner: "AR-D848 1" (AR-D848)
- 2026-12-17: T3 (disk watch): the resources line budget in test/structure.test.ts goes from 661 to 824 (+163), `disk-watch.ts` at 154 lines; recorded by the coordinator from the worker's report.
- 2026-12-17: T1 (no Discord message lost): core's line budget goes from 7697 to 7706 (+9) and discord's from 983 to 1047 (+64) in test/structure.test.ts, no file into yellow or red; recorded by the coordinator from the worker's report.
- 2026-12-17: T2 (test folders always removed): `core/testing`'s line budget goes from 413 to 461 (+48) and manage's from 1477 to 1556 (+79) in test/structure.test.ts, no file into yellow or red; recorded by the coordinator from the worker's report. The worker departs from the plan: every process that loads the test kit removes dead runs' folders, not only the runner, since on Node 24 the runner does not load the kit; to be judged in review and told to the owner.
- 2026-12-17: T3 fix round after review FAIL: the resources line budget goes from 824 to 830 (+6), `disk-watch.ts` at 159 lines, no file into yellow or red; recorded by the coordinator from the worker's report.
- 2026-12-17: T4 (watchdog): core's line budget goes from 7700 to 7707 (+7), discord's from 983 to 998 (+15) and orchestration's from 3350 to 3476 (+126, `watchdog.ts` at 95 lines) in test/structure.test.ts, measured from main; with T1 merged first, core 7713 and discord 1062. No file into yellow or red; recorded by the coordinator from the worker's report.
- 2026-12-17: AR0799 part 1 total budget raised to $20: it merges main, reruns check, test and mutate, and goes to a merge-only review; the owner: "AR-D853 1, AR-D854 1, AR-D855 1, AR-D856 1, AR-D857 1" (AR-D857)
