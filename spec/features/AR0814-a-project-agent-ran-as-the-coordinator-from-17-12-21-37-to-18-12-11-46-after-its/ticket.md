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

Not yet known: which session's conversation each `omp --continue` resumed after 21:37, and whether a role, a session dir or the handoff path was crossed.

- Kind: fix

## Done means

<!-- Each observable result, and the test that proves it; the project's checks pass. -->

## Scope

In:
<!-- - `path/to/file.ts`: what changes there. -->

Out:
<!-- - What this ticket does not do, and which ticket does. -->

## Decisions

<!-- - YYYY-MM-DD: one decision the human made, in one line. -->
