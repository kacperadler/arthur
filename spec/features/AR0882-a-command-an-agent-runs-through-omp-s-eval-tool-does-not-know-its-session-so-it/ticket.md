# AR0882 - A command an agent runs through omp's eval tool does not know its session, so it passes as the owner's terminal

```json
{
  "id": "AR0882",
  "title": "A command an agent runs through omp's eval tool does not know its session, so it passes as the owner's terminal",
  "date": "2026-12-27"
}
```

## Description

An agent of Arthur (the coordinator, a project agent, a role agent) can run a command in two ways: omp's bash tool and omp's eval tool. A command started from eval code does not know which agent runs it, so Arthur takes it for the owner typing in a terminal: its files go to the main chat, its limits do not apply, and the log names the owner. After this ticket both ways know the agent.

## Goal

The vision says a project agent talks in its own chat and works only on its project. Evidence, 2026-12-27:

- 08:52, a project's role agent ran `arthur send` five times and the files landed in the main channel, not in its chat. `.arthur/events.jsonl`, seq 62581 to 62585, logs them as `user:terminal:<OS user>`; its other commands are `agent:<project>/<agent>`. That agent said it had run them the second way.
- Measured in the coordinator's session the same day, by variable name: a bash call holds `ARTHUR_ORCHESTRATION_FOLDER`, `ARTHUR_ORCHESTRATION_CONTEXT`, `ARTHUR_SESSION_FOLDER` and more; the eval tool's Python kernel, and a process it starts with `subprocess`, hold no `ARTHUR_` variable at all (omp gives the kernel a short list of its own). The kernel's helper `sh()` does hold them. The JavaScript kernel was not measured.
- `sessionOf` (`packages/orchestration/src/sessions.ts:73`) knows a session by `ARTHUR_ORCHESTRATION_FOLDER` alone, so from such a process it answers `undefined`, which every caller reads as "a terminal". Read from the code, not tried: a project agent may then spawn, continue and pre-approve for other projects (`spawn-rules.ts:36`, `orchestration.ts:106`) and act on their decisions (`decision-commands.ts:59`); the actor in the log is the owner (`actor.ts`).
- `ARTHUR_PROJECT` is missing there too, so a project agent's command without `--project` acts on the main project (`packages/core/src/cli.ts:25`), and `ARTHUR_ORCHESTRATION_SESSION`, so a role agent's `arthur restart` restarts another session (`packages/session/docs/commands/restart.md:33`).
- The process tree still tells: the kernel is a child of the session's `omp`, and each session's folder holds that process's pid and start time in `coordinator.pid` (`PID_FILE` and `startTime`, `coordinator.ts:26` and `:51`).

- Kind: fix

## Done means

- A command run by a process with no `ARTHUR_ORCHESTRATION_FOLDER` whose ancestor is a session's live agent (the pid and the start time its `coordinator.pid` names) belongs to that session, the nearest one when several are. A test starts a real process tree for it, without the variable: before the change the session is `undefined`, after it is that session.
- From such a process, one test each: `arthur send` goes to the agent's own chat; the event's actor is the agent; a spawn for another project is refused; a command without `--project` acts on the agent's project; `arthur restart` restarts that agent's session.
- Unchanged, each with a test: a terminal with no such ancestor; a pid file whose start time does not match (a reused pid), missing or broken; a process inside a job, which stays `job:<id>` even when its ancestors hold a session's agent; the variable, when set, wins and no process is looked up.
- The ancestors are read in a way that works on Linux and macOS (`ps`), at most once per command.
- `docs/plugin-api.md` ("Who acted"), `packages/orchestration/docs/commands/coordinator.md`, `packages/core/docs/commands/help.md` and `packages/session/docs/commands/restart.md` say how a session is known.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/orchestration/src/sessions.ts` (`sessionOf`), and `coordinator.ts` only if `startTime` or `PID_FILE` has to move: the session from the process tree when the variable is missing.
- `packages/core/src/cli.ts`: the default project of a command, when neither `--project` nor `ARTHUR_PROJECT` names one, from the session. The core names no plugin: it asks what a plugin provides.
- The session plugin's reading of `ARTHUR_ORCHESTRATION_SESSION` for `arthur restart`.
- The docs named above, and the tests.

Out:
- Changing omp, or what it gives its kernels.
- A boundary against an agent that hides who it is: this stays a check against a slip, as the docs say (AR0667 plans the sandbox).
- AR0814 (a project agent that ran as the coordinator after a restart): another cause, not explained by this one.

## Decisions

- 2026-12-28: Ticket approved by the owner: AR0882, a command run through the eval tool knows its session, budget $9.69; the owner: "AR-D955 yes" (AR-D955)
- 2026-12-28: Line budget of packages/orchestration raised from 3850 to 3900 in test/structure.test.ts by the merge of main (84c28580): AR0881 and AR0882 each fit under 3850, together they hold 3860 lines.
