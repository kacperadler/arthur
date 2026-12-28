# AR0814 - A project agent ran as the coordinator from 17.12 21:37 to 18.12 11:46, after its session restarted with the coordinator conversation

```json
{
  "id": "AR0814",
  "title": "A project agent ran as the coordinator from 17.12 21:37 to 18.12 11:46, after its session restarted with the coordinator conversation",
  "date": "2026-12-18"
}
```

## Description

A project's own agent did the coordinator's work for about 14 hours: it ran Arthur's tickets, reviews and merges and wrote the coordinator's handoff, while the coordinator's own conversation stood still. Find why, and make a session know and keep its role after every restart.

## Goal

Evidence, 18.12:
- The project agent wrote to the coordinator (`arthur agent tell`, ~12:10): since 17.12 21:37 its session "has also run Arthur (AR) work as coordinator and wrote .arthur/session/handoff.md", and only now `arthur agent tell` named it the project agent.
- The coordinator's conversation wrote its last handoff at 17.12 ~21:37, before the restart AR0792's merge made due; its next start read a handoff dated 18.12 ~11:46 that it did not write.
- The project agent's own handoff folder, `.arthur/session/agents/<project>/`, is empty.
- At 17.12 21:31 a mutant SIGKILLed the user's systemd manager with every Arthur process (AR0742's incident); the restarts around it (21:31, 21:37) are the likely start [INFERENCE, not traced].
- Now (18.12 11:46 restart) the two sessions run apart: the coordinator in tmux `arthur`, the agent with `--session-dir .arthur/orchestration/agents/<project>/sessions`.

It happened again, the other way round, at the restart of 28.12 10:15 (after AR0851's merge), and this time the cause was read from the files:
- The coordinator's process (pid 2854198, tmux session `arthur`, `/dev/pts/3`, no `ARTHUR_ORCHESTRATION_SESSION`) went on with the marketing agent's conversation, `.arthur/orchestration/agents/<project>+marketing/sessions/2026-12-27T22-00-31-201Z_*.jsonl`: this session's own turns are in that file, while the coordinator's file in `~/.omp/agent/sessions/-arthur/` was last written at 10:15:16, by the exit of the session before.
- omp keeps the last conversation of each terminal in `~/.omp/agent/terminal-sessions/`. `pts-3` there was written on 27.12 at 23:00:38 by the marketing agent, which ran on `/dev/pts/3` that night; it names the folder `/home/kacper/arthur` and the marketing file. All sessions share that folder, so after a restart that hands out the terminals in another order, `omp --continue` finds another session's conversation.
- The coordinator alone starts without `--session-dir` (`packages/orchestration/src/coordinator.ts:138` adds it for a project's agent only).
- The system prompt, the inbox and the handoff folder were the coordinator's own; only the conversation was crossed. Two processes then wrote to one conversation file.
- 17.12 fits the same cause [INFERENCE: its terminal files are overwritten].

Not measured: whether `--continue` with `--session-dir` always stays in that folder, whatever the terminal's file names.

- Kind: fix

## Done means

- Every session `arthur run` starts, the coordinator included, goes on with its own conversation after a restart, whatever terminal it gets. The coordinator starts with `--session-dir <home>/orchestration/sessions`; a test of the start command fails before the change and passes after.
- Shown once with the real omp, in a temporary folder and a temporary `PI_CODING_AGENT_DIR`: a terminal file that names another session's conversation does not win over `--session-dir`. If it does win, each session is started with `--resume <the newest conversation in its own folder>` instead, with a test of an empty folder (a new conversation) and of two conversations (the newest).
- The first start after the change finds no conversation in the new folder and begins a new one, which reads the handoff as after `/restart fresh`; the docs say so.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/orchestration/src/coordinator.ts`: the start command.
- `packages/orchestration/test/`: the tests above.
- `packages/orchestration/docs/commands/coordinator.md`: where the coordinator's conversations are, and that a restart goes on with its own.

Out:
- Moving or repairing conversations already written: the old ones stay where they are.
- What a command run through omp's eval tool takes for its session: AR0882.

## Decisions

- 2026-12-28: Ticket approved by the owner: AR0814, after a restart each session goes on with its own conversation, budget $9.69; the owner: "AR-D956 yes" (AR-D956)
