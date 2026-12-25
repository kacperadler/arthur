# AR0865 - A Chatterbox run keeps going without a time limit when the command that started it is killed

```json
{
  "id": "AR0865",
  "title": "A Chatterbox run keeps going without a time limit when the command that started it is killed",
  "date": "2026-12-25",
  "machine": "local"
}
```

## Description

The voice for a reel is made by a heavy program (Chatterbox) whose time limit lives only in the command that started it. When that command is killed, the program runs on with no limit. After this ticket systemd itself ends it.

## Goal

The leftover process holds up to 4 cores and 8 GB that jobs and the coordinator need. Evidence, from the audit of 2026-12-25 at `23bce732` (F1 of AR0838):

- `packages/speak/src/chatterbox.ts:48-50`: the systemd scope gets `CPUQuota`, `MemoryMax` and `MemorySwapMax`, but no time limit; `timeoutSeconds` is passed only to `jobs.run`.
- `packages/core/src/job-machine.ts`, `execute`: that limit is a `setTimeout` in the calling process. The audit ran `sleep` through it with a 2 s limit and killed the caller at 1.2 s: the `sleep` ran on past the limit.
- `packages/speak/docs/speak.md`, "Cost": a 60 s voice takes about 10 minutes on 4 cores, so a shell with a shorter timeout kills `arthur reel voice` mid-run.
- `systemd.scope(5)`: a scope takes `RuntimeMaxSec=` since systemd 244; this server has 255. The coordinator ran `systemd-run --user --scope --quiet --collect -p MemorySwapMax=0 -p RuntimeMaxSec=2 -- sleep 20` here on 2026-12-25: it was ended after 2 s, exit 143.

- Kind: fix

## Done means

- The scope's arguments hold `-p RuntimeMaxSec=<seconds>`, 60 above `chatterbox.timeoutSeconds`, so the caller's own limit still ends a run first and its line stays `chatterbox: timed out after <chatterbox.timeoutSeconds> s`.
- The test in `packages/speak/test/chatterbox.test.ts` that pins the scope's arguments holds the new one, for the default and for a set `timeoutSeconds`, and fails before the change.
- `packages/speak/docs/speak.md`, "How it runs", shows the command with it and says why the limit is there twice.
- What `arthur say` and `arthur reel voice` print is unchanged.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/speak/src/chatterbox.ts`
- `packages/speak/test/chatterbox.test.ts`
- `packages/speak/docs/speak.md`

Out:
- Removing a WAV a killed caller leaves in the plugin's folder: a little disk, nothing to do with the limit.
- The core's `jobs.run`.

## Decisions

- 2026-12-25: Source: audit spec/quality/2026-12-25.md
- 2026-12-25: Source: F1 of AR0838
- 2026-12-25: Pre-approved by policy: fix from audit spec/quality/2026-12-25.md, 3 Scope files, budget $3 of the $3 cap
