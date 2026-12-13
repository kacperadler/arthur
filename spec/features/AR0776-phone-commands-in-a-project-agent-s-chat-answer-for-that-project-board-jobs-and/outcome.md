# AR0776 - Outcome

- Merged: 2026-12-13, `ee931472`
- Branch: arthur/2026-12-13-worker-bb62ef47
- Reviews: review-1.md PASS
- Cost: worker $10.55, reviews $0.44; review rounds 1

## What went in

- packages/core/src/commands.ts: `PhoneFrom` has `project`, which the host sets from orchestration's `chat.project`.
- packages/core/src/plugin-host.ts: `commands.route` drops a channel's `project` and passes the one `chat.project` answers for `{ channel, place, instance }`.
- packages/core/src/job-records.ts: the jobs list takes a project filter and says `no jobs of project <p>` when it has none.
- packages/core/src/job-commands.ts: `/jobs` lists the chat's project's jobs; new menu line.
- packages/core/test/commands.test.ts: the host route takes the project from `chat.project`, never from a channel, and gives none when nothing answers.
- packages/core/test/job-records.test.ts: `/jobs` in a project's chat, in any other place, and for a project with no jobs.
- packages/core/docs/commands/help.md: "Phone commands" says a command gets its chat's project.
- packages/core/docs/commands/jobs.md: what `/jobs` lists in a project agent's chat.
- packages/orchestration/src/orchestration.ts: provides `chat.project` from the same `sessionFor` the inbox uses.
- packages/orchestration/src/board-commands.ts: `/board`, `/task` and `/plan` use the chat's project.
- packages/orchestration/test/board-commands.test.ts: those three in a project agent's place and in every other place, with the real mapping and the main bot.
- packages/orchestration/docs/commands/board.md: what `/board` shows in a project agent's chat.
- packages/orchestration/docs/commands/task.md: a bare number in a project agent's chat is that project's ticket.
- packages/orchestration/docs/commands/plan.md: the same for `/plan`.
- packages/orchestration/docs/commands/coordinator.md: "Project agents" says phone commands in an agent's chat act on its project.
- packages/findings/src/findings-command.ts: `/findings <n>` uses the chat's project.
- packages/findings/test/findings-command.test.ts: `/findings` in a project's chat, with a prefix there, and in other places.
- packages/findings/docs/commands/findings.md: what `/findings` answers in a project agent's chat.
- packages/activity/src/log-command.ts: `/log` keeps only the chat's project's lines.
- packages/activity/test/log-command.test.ts: `/log` in a project's chat and in other places.
- packages/activity/docs/commands/log.md: what `/log` shows in a project agent's chat.
- packages/stats/src/stats-command.ts: `/stats` is the chat's project's spend.
- packages/stats/test/spend.test.ts: `/stats` in a project's chat and in other places.
- packages/stats/docs/commands/stats.md: what `/stats` shows in a project agent's chat.
- packages/manage/src/pyramid.ts: `/pyramid` without a project name starts on the chat's project.
- packages/manage/src/repeats-command.ts: `/repeats` and `/repeats retro` use the chat's project.
- packages/manage/src/retro.ts: `/retro` sends the chat's project's page; `sendFile` sends by the command's bot (`instance`).
- packages/manage/test/pyramid.test.ts: `/pyramid` in a project's chat, with a project named there, and through another bot.
- packages/manage/test/repeats.test.ts: `/repeats` and `/repeats retro` (focus kept) in a project's chat and in other places; `load` takes extra projects.
- packages/manage/test/retro.test.ts: `/retro` in a project's chat, sent by its bot, and in other places; `load` takes extra projects.
- packages/manage/docs/commands/pyramid.md: what `/pyramid` starts in a project agent's chat.
- packages/manage/docs/commands/repeats.md: what `/repeats` and `/repeats retro` do in a project agent's chat.
- packages/manage/docs/commands/retro.md: `/retro` in a project agent's chat, sent by the bot the command came through.
- packages/session/src/restart-command.ts: `/restart` picks the session from the chat's project.
- packages/session/src/sessions.ts: `sessionFrom`, the plugin's own copy of the chat lookup, is deleted.
- packages/session/test/restart-setup.ts: the fake host answers `chat.project` for the agents' chats and for a project with no session.
- packages/session/test/sessions.test.ts: `/restart` follows the chat's project, and gets the coordinator for a project with no session.
- packages/session/docs/commands/restart.md: `/restart` gets its agent's project from the host.
- docs/plugin-api.md: `PhoneFrom.project`, the `chat.project` row, and the AR0776 entry under "Changes since entry 51".
- spec/roadmap.md: entry 86 names AR0776 and what it delivers.
- test/structure.test.ts: line budgets core 7687, manage 1477, orchestration 3324.
- spec/features/AR0776-phone-commands-in-a-project-agent-s-chat-answer-for-that-project-board-jobs-and/findings.md: F1, `/stopall` in a project's chat stops every project's jobs (open).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1935/2007 passed.

## Left open

- Deferred (client summary): F1. /stopall in a project agent's chat still stops every project's jobs
