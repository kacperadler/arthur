# AR0801 - A review cannot start while a restart is due: the guard tells it to pass --ignore-restart, and arthur review refuses that flag

```json
{
  "id": "AR0801",
  "title": "A review cannot start while a restart is due: the guard tells it to pass --ignore-restart, and arthur review refuses that flag",
  "date": "2026-12-16"
}
```

## Description

While a restart is due, `arthur review` is refused by the session's restart guard, whose refusal says to pass `--ignore-restart`; `arthur review` refuses that flag as unknown. So no review can start until every job has ended and `arthur run` restarted, which a long job can delay for hours. `arthur review` takes `--ignore-restart` as `arthur spawn` and `arthur continue` do.

## Goal

Evidence, 2026-12-16 at about 19:05, while AR0795's merge made a restart due:
- `arthur review 2026-12-16-worker-5d20db59` printed `arthur review: refused by session: restart due: AR0795 changed Arthur's code since arthur run started 2026-12-16 16:45 at 01f1130; restart arthur run once no job and no merge runs, or pass --ignore-restart` (the text of `packages/session/src/restart-guard.ts:72`).
- `arthur review 2026-12-16-worker-5d20db59 --ignore-restart` printed `usage: arthur review <worker job> [--round <n>]` (`packages/delivery/docs/commands/review.md:72`: an unknown flag prints the usage line and exits 2).
- `packages/delivery/src/review-command.ts:31` calls `host.jobs.spawn({ task, kind: "review", project, fetch })` with no `ignoreRestart`, while `host.jobs.spawn` takes one (`packages/core/src/jobs.ts:39`) and `arthur spawn` passes it (`packages/core/src/spawn-command.ts:37`).
- The same refusal was met by a project agent on another project's review the same evening, so it is not one coordinator's slip.
- Kind: fix

## Done means

- `arthur review <worker job> --ignore-restart`, the switch anywhere among the flags, starts the review while a restart is due; the restart guard's other refusals and every other `beforeSpawn` check still apply. A test with a guard that refuses unless `ignoreRestart` shows the review refused without the switch and started with it.
- Without the switch nothing changes: the same refusal, the same exit code; tested.
- `packages/delivery/docs/commands/review.md` names the switch, in the usage line and the flags, as `spawn.md` does.
- `npm run check`, `npm test` and `npm run mutate` pass on the tip.

## Scope

In:
- `packages/delivery/src/review-command.ts`: the `--ignore-restart` switch, passed to `host.jobs.spawn` as `ignoreRestart: true`.
- `packages/delivery/test/review.test.ts`: the two cases above.
- `packages/delivery/docs/commands/review.md`: the usage line and the switch.

Out:
- The hand-back's automatic review after a FAIL (`hand-back.ts`): it is started by delivery, not by a command, and waits for the restart as every automatic spawn does.
- Whether the restart guard should hold reviews at all: unchanged.

## Decisions

- 2026-12-16: Source: a finding of a project agent, confirmed by the coordinator.
- 2026-12-16: AR0801 approved: arthur review takes --ignore-restart, budget $10.48; the owner: "AR-D852 1" (AR-D852)
