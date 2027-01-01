# AR0926 - A project or role agent whose spawn was refused with restart due is not woken after the restart, so its approved tickets wait for the owner

```json
{
  "id": "AR0926",
  "title": "A project or role agent whose spawn was refused with restart due is not woken after the restart, so its approved tickets wait for the owner",
  "date": "2027-01-01"
}
```

## Description

When a merge has changed Arthur's code, every spawn and continue is refused until `arthur run` restarts. After that restart nobody tells a project agent or role agent whose spawn was refused that it can start now, so its approved tickets wait until the owner writes to it. It gets one message after the restart, naming what was refused.

## Goal

An approved ticket starts without the owner having to notice that it did not. He asked for this on 2027-01-01.

- Kind: fix

Evidence:
- On 2026-12-31 at 23:00 a role agent's spawn of two approved tickets was refused: `arthur spawn: refused by session: restart due: AR0898 changed Arthur's code since arthur run started 2026-12-31 20:24 at 0603fa1; ...`. `arthur run` restarted at 23:39 and again on 2027-01-01 at 00:56. The next message in that agent's session is the owner's own, at 01:27, telling it that new jobs can start.
- `packages/session/src/restart-guard.ts:69-73`: the guard returns its refusal and keeps nothing about who was refused.
- `packages/session/src/restart.ts`, the restart due (slot `due`): only the coordinator writes a handoff for it and gets the "just started again" message, which is why the coordinator goes on by itself.
- The pattern exists: `packages/resources/src/room.ts:82-96` keeps a refusal for lack of room in a file and sends one message once there is room.

## Done means

- A spawn or continue refused by the restart guard in the session of a project agent or a role agent is kept, on disk, for that session: the tickets of the refused spawn, or the job of the refused continue where the check knows it. Who was refused comes from the provided name `actor`.
- At its next start, once the code is noted anew, `arthur run` sends each such session one `coordinator-message`, by its `project` and `agent`, so it reaches that agent and no other: a restart is no longer due, and what was refused can be started now, each ticket named once. Several refusals of one session make one message.
- The record is removed as the message is sent: a second start sends nothing. A start that does not clear the guard's reason sends nothing and keeps the record.
- The message says that it approves nothing: the agent starts only what the owner approved and what has not been started since.
- Nothing is kept for: a refusal by another check (room, `maxAgents`, a plan), a spawn with `--ignore-restart`, the coordinator's own session, which its restart already wakes, delivery's own retries in `arthur run`, and a command in the owner's terminal.
- A kept record that cannot be read, or that names an agent no longer in the config, never stops `arthur run`'s start: it is logged and removed.
- Each point above has a test in `packages/session/test/` that fails without the change.
- `packages/session/docs/session.md`, "The restart guard", says what is kept, when the message goes out and to whom.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/session/src/restart-guard.ts`, and `session.ts` where the guard is registered and the start notes the code; a new file beside them if the guard's file grows past one job.
- `packages/session/docs/session.md`; the plugin's tests.
- `docs/plugin-api.md`, only if a provided name or an event changes.
- `test/structure.test.ts`: a line budget raise of `session`, if it is needed.

Out:
- The roles and procedures of the agents: the message says what to do by itself.
- The message on free room (`packages/resources/`): it goes to the coordinator alone too, also when a project agent was refused. That is a gap of its own, left as it is here.
- Starting the refused job by Arthur itself: the agent decides.

## Decisions

- 2027-01-01: The owner asked for this ticket in chat.
- 2027-01-01: Ticket approved by the owner: AR0926, agents whose spawn was refused by a due restart are woken after it, budget $9.87; the owner: "AR-D1034 1" (AR-D1034)
- 2027-01-01: The line budget of `session` goes from 1100 to 1150: the package counts about 1130 lines with the kept refusals (the worker, at 5edd6330).
