# AR0888 - A schedule entry wakes only the coordinator, so a project agent gets its scheduled work through a hand-passed message

```json
{
  "id": "AR0888",
  "title": "A schedule entry wakes only the coordinator, so a project agent gets its scheduled work through a hand-passed message",
  "date": "2026-12-29"
}
```

## Description

A schedule entry with a message always goes to the coordinator, also when the work is a project agent's. The coordinator then spends a turn of its own to pass it on by hand. After this change an entry can name a project, or one role agent of it, and its message wakes that session directly.

## Goal

Work set for a time reaches the agent that does it, without a coordinator turn in between and without depending on the coordinator being free.

- Kind: feat

Evidence (2026-12-29):

- `packages/schedule/src/sweep.ts:40` emits `coordinator-message` with `{ text }` alone, so orchestration (`packages/orchestration/src/inbox.ts:84`, `ownerOf`) hands every scheduled message to the coordinator, although the event already takes `project` and sends such a message to the project's lead.
- Every day at 08:45 the coordinator is woken by the entry `project-daily` only to run `arthur agent tell` with the same work for a project's agent.
- On 2026-12-29 a role agent asked the coordinator to wake it at 09:10 on three days, since no schedule entry can. Three entries were added whose only text is the `arthur agent tell` to run.
- F3 of AR0850: `packages/schedule/src/sweep.ts:93`, a job of an entry that did not start is told to the coordinator, not to the lead of the project the entry names.

## Done means

1. An entry's `action` takes an optional `project` and, only beside it, an optional `agent` (a role agent of that project). `arthur schedule add <id> <at> --message <text> --project <name> [--agent <name>]` writes them, and `list` names them. The config's entries and the file's take the same keys.
2. When the entry runs, its message wakes the project's agent, or the role agent it names, marked `[Arthur: schedule]` as today. An entry that names neither goes to the coordinator, unchanged.
3. An `agent` without a `project`, an unknown project and an unknown role agent are refused at `add`, changing nothing, each refusal naming what exists. An entry in the file or the config that names a session removed since still runs, and its message goes where `arthur agent tell` sends one for a removed session: a role agent's to its lead, a project's to the coordinator.
4. The message that a job did not start carries the project the entry names, so its lead hears it.
5. Tests in `packages/schedule/test/` and `packages/orchestration/test/` for 1 to 4; each fails when its rule is removed. The three-way case (coordinator, lead, role agent) is tested through orchestration's routing with the fake host.
6. `arthur schedule --help`, the `coordinator-message` row and an entry in `docs/plugin-api.md`, and `arthur coordinator --help` say it.
7. `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/schedule/src/`: the entry's keys, `add`, `list` and the sweep; `packages/schedule/docs/`; `packages/schedule/test/`.
- `packages/orchestration/src/inbox.ts` and `owners.ts`: a `coordinator-message` that names a role agent; `packages/orchestration/docs/commands/coordinator.md`; `packages/orchestration/test/`.
- `docs/plugin-api.md`.

Out:
- Which sessions may run `arthur schedule add`: unchanged.
- The owner's own entries: the coordinator moves them after the merge.

## Decisions

- 2026-12-29: Source: seen by the coordinator on the daily hand-pass and a role agent's request
- 2026-12-29: Source: F3 of AR0850
- 2026-12-29: Ticket approved by the owner: AR0888, a schedule entry can wake a project agent or role agent directly, budget $16.60; the owner: "AR-D960 AR-D961 AR-D962 AR-D963 AR-D964 AR-D965 AR-D966 AR-D967 AR-D968 AR-D969 AR-D970 AR-D971 AR-D972 yes" (AR-D964)
