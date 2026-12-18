# AR0792 - Outcome

- Merged: 2026-12-17, `3daead8c`
- Branch: arthur/2026-12-14-worker-f9be5b60
- Reviews: review-1.md FAIL, review-2.md FAIL, review-3.md FAIL, review-4.md PASS
- Cost: worker $146.59, reviews $3.38; review rounds 4

## What went in

- `packages/orchestration/src/sessions.ts`: checks the piece's `agents` key — names in the core role rule's form — and lists one session per lead and role agent, with `agent`, `+` folders and tmux names.
- `packages/orchestration/src/orchestration.ts`: registers `agent-<name>` roles, labels chats and doctor lines per agent, answers `orchestration.sessions` with `agent`, restarts by session name; header merged with main's watchdog line.
- `packages/orchestration/src/coordinator.ts`: supervises a role agent under its `<project>/<agent>` target: env, context command, stop hint and `role agent` log lines.
- `packages/orchestration/src/coordinator-commands.ts`: `attach`/`coordinator stop|context` accept `<project>/<agent>` and refuse an unknown agent naming the project's agents.
- `packages/orchestration/src/context.ts`: builds a role agent's context on the role `agent-<name>`, adds the `## Session` part naming which agent this session is and its command form, and lists agents as `<project>/<agent>` in the coordinator's.
- `packages/orchestration/src/agent-command.ts`: lists tell targets (coordinator and leads) once each; a role agent's session may tell them.
- `packages/orchestration/roles/project.md`: gains "Several agents in one project"; stop, attach and context keyed to the `## Session` form so a role agent never uses the lead's; today's tell targets and role agent `[from]` marks.
- `packages/orchestration/roles/coordinator.md`: names role agent `[from agent:<project>/<agent>]` marks.
- `packages/orchestration/docs/commands/coordinator.md`: the "Role agents" section with the exact name form and refusals, the `## Session` context part, the session-name restart contract, usage lines, the 2.8 GB memory note.
- `packages/orchestration/docs/commands/attach.md`: usage and refusals for `<project>/<agent>`.
- `packages/orchestration/docs/commands/agent.md`: a role agent's session as a tell sender.
- `packages/orchestration/docs/orchestration.md`: one paragraph naming role agents.
- `packages/orchestration/test/role-agents.test.ts`: the entry's refusals, sessions, starts, crash isolation, commands, context with its `## Session` lines, doctor, tell and the real-tmux `+` attach test.
- `packages/orchestration/test/project-agents.test.ts`: pinned messages updated to the new piece shape and restart contract.
- `packages/orchestration/test/context.test.ts`: the project-agent context pin gains `## Session`; the coordinator's context has neither `## Session` nor `## Slots`.
- `packages/orchestration/test/coordinator.test.ts`: usage and restart-refusal expectations updated.
- `packages/orchestration/test/fake-tmux.ts`: the fake omp crashes by session name, so a role agent named `crash` crashes alone.
- `packages/session/src/sessions.ts`: session folders named from orchestration's answer (`<project>+<agent>`), `agent` field, `role agent` labels, guards on a malformed answer.
- `packages/session/src/restart.ts`: calls `coordinator.restart` with the session's name.
- `packages/session/src/restart-command.ts`: `/restart` resolves its session by the chat it came from (main's stuck wording kept); `arthur restart` in an agent's own shell restarts that session itself.
- `packages/session/docs/session.md`: role agent folders, labels, notices and the own-shell restart under "Project agents".
- `packages/session/docs/commands/restart.md`: per-channel restart for leads and role agents, by session name, and the own-shell rule.
- `packages/session/test/restart-setup.ts`: fake restart keyed by session name; role agent entries in the sessions helper.
- `packages/session/test/sessions.test.ts`: role agent folder, per-channel `/restart` (the main-bot match included), own-shell `arthur restart` and malformed-answer guard tests.
- `packages/session/test/service.test.ts`: main's stuck-restart test pins session names in `coordinator.restart`.
- `packages/stats/src/spend-read.ts`: reads `sessions/` recursively so a role agent's nested session file counts.
- `packages/stats/docs/stats.md`: names the nested role agent session file.
- `packages/stats/test/stats.test.ts`: the extension writes a role agent's turns one folder down.
- `packages/stats/test/spend.test.ts`: the spend reads a nested role agent session file.
- `docs/plugin-api.md`: role-agent rows combined with main's marketing-meta consumer in `orchestration.sessions`.
- `arthur.config.example.ts`: the `agents` key beside main's `ads` example.
- `README.md`: orchestration and session rows name role agents.
- `arthur.mmd`: the project-agents node names role agents and `arthur attach project/agent`.
- `docs/architecture/core-and-plugins.mmd`: the project-agents node names role agents.
- `test/structure.test.ts`: orchestration budget 3542 and session budget 1062, the merged tree's measured numbers.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2105/2178 passed.

## Left open

- Findings: none; no findings.md on this ticket.
