# AR0808 - A phone command does not run when the event log cannot be written, and the owner gets no answer

```json
{
  "id": "AR0808",
  "title": "A phone command does not run when the event log cannot be written, and the owner gets no answer",
  "date": "2026-12-18"
}
```

## Description

When the event log cannot be written (a full disk), every phone command (`/jobs`, `/health`, ...) fails silently: the core logs the command before it runs it, the log write throws, and the channel has already marked the message heard. This ticket makes a command that cannot be logged still run and answer, with one stderr line about the log.

## Goal

AR0799 promised that no message is lost on a full disk, and `/jobs` is the command the owner needs most then.

Evidence:
- `packages/core/src/plugin-host.ts:109-112`: `route` calls `bus.emit(..., "phone-command", ...)` before `commands.route(...)`; a throw from the emit means the command never runs.
- `packages/core/src/event-log.ts` (`append`): `writeFileSync(fd, ...)` with no catch, so the error leaves through `eventBus.emit` (`events.ts:85-98`).
- Reproduced with `events.jsonl` linked to `/dev/full`: `eventBus(home).emit('discord','phone-command',{text:'/jobs'})` printed `emit threw: ENOSPC: no space left on device, write`.
- `packages/discord/src/receive.ts:105-106`: the message is marked heard before `host.commands.route`, so no reply goes out and it is never read again. `packages/telegram/src/poll.ts:84` and `packages/discord/src/interaction.ts:35` use the same `route`.

- Kind: fix

## Done means

- A phone command whose `phone-command` event cannot be logged still runs and its answer is sent; stderr gets one line naming the command and the log error.
- A core test against the real plugin host, beside `actor.test.ts:83-100`: with `events.jsonl` unwritable (linked to `/dev/full` or a read-only file), `/ping` still answers. It fails on main and passes on the branch.
- `docs/plugin-api.md:212` says a command that cannot be logged still runs.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/core/src/plugin-host.ts` (`route`).
- `packages/core/test/actor.test.ts` or a test beside it.
- `docs/plugin-api.md`.

Out:
- Telegram's and Discord's own code: they all go through this one `route`.
- The `String(error)` throw in `events.ts:141` (AR0799 F3).

## Decisions

- 2026-12-18: Source: audit spec/quality/2026-12-18.md
- 2026-12-18: Source: F2 of AR0799
- 2026-12-18: Pre-approved by policy: fix from audit spec/quality/2026-12-18.md, 3 Scope files, budget $3 of the $3 cap
- 2026-12-18: Line budget raised for AR0808: core 7721 -> 7722 (+1, the try/catch around the phone-command emit); measured by test/structure.ts.
