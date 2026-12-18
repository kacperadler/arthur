# AR0822 - A machine whose kernel leaves its jobs signals unscoped says so nowhere on the main host

```json
{
  "id": "AR0822",
  "title": "A machine whose kernel leaves its jobs signals unscoped says so nowhere on the main host",
  "date": "2026-12-18"
}
```

## Description

A job on another machine whose kernel is older than Linux 6.12 runs with its signals unscoped, so it can kill every process of that machine's user, and nothing on the main host shows it. `arthur machines` would name it.

## Goal

F1 of AR0810 (security), found by its worker: `core signals` (`packages/core/src/requirements.ts:124`) probes only the kernel `arthur doctor` runs on; a machine's `online` line (`packages/machines/src/machines.ts:143`, `online (<os> <arch>, arthur <version>)`) says nothing of its Landlock ABI. The plan's option (a) keeps such a job starting, so the owner never sees the gap. Today only `local` exists (`arthur machines`), so this matters once a second machine is added.

- Kind: security

## Done means

- The machines plugin's check, which already reaches each machine over SSH for its `online` report, also reads its Landlock ABI and adds `(signals not scoped: Landlock ABI <n>)` to that machine's line when the ABI is below 6, as a note that refuses nothing.
- Tests against the fake host: ABI 5 shows the note, ABI 6 and 8 do not, a machine without Landlock shows what `core sandbox` says for it; a probe that fails names the failure and does not mark the machine offline.
- `packages/machines/docs/` names the note; `npm run check` and `npm test` pass.

## Scope

In:
- `packages/machines/src/machines.ts`
- `packages/machines/test/` (its machine-check test)
- `packages/machines/docs/machines.md`

Out:
- Refusing a spawn on such a machine: it waits on the plan's open question (a).

## Decisions

- 2026-12-18: Source: F1 of AR0810
- 2026-12-18: Not yet: AR0822 stays in planning while this server is the only machine; the owner: "AR-D879: 2" (AR-D879)
