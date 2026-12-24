# AR0856 - Outcome

- Merged: 2026-12-24, `c0348904`
- Branch: arthur/2026-12-23-worker-2fbf5892
- Reviews: review-1.md FAIL, review-2.md FAIL, review-3.md FAIL, review-4.md PASS
- Cost: worker $17.57, reviews $6.53; review rounds 4

## What went in

- arthur.config.example.ts: the `title`/`about` comment no longer says the coordinator reads the line every turn
- docs/plugin-api.md: records the fake omp's new behavior and steps under AR0856, beside main's AR0838 entry, and says plugin context lines arrive quoted under the plugin's name
- packages/core/docs/commands/config.md: says a value is hidden in the form JSON writes it too
- packages/core/src/fake-agent.ts: keeps omp-style session entries (kept by `--continue`), keeps returned messages, calls `context` handlers, and can cancel a turn, compact or `/clear`
- packages/core/src/secret-names.ts: hides each secret value as it is and as JSON writes it inside a string
- packages/core/src/testing.ts: the `fakeAgent` comment names the files the fake writes, `session.jsonl` and `context.jsonl` included
- packages/core/test/secret-names.test.ts: covers values with a quote, a backslash and a control character, whole and split across chunks
- packages/develop/docs/commands/eval.md: names the context's `### Time`
- packages/manage/docs/commands/retro-due.md: names the `### manage` part
- packages/manage/docs/manage.md: names the `### manage` part
- packages/orchestration/docs/commands/coordinator.md: describes the two parts of the context, what reaches the conversation, `--parts`, the new formats and the new usage message, and lists umami's line
- packages/orchestration/docs/commands/decision.md: an open decision shows since when it has been open, and the coordinator's context lists it
- packages/orchestration/docs/commands/silent.md: silent mode is a quoted `### Silent` part, and a broken state is named in the context
- packages/orchestration/docs/orchestration.md: says the coordinator gets its inbox and its context
- packages/orchestration/roles/coordinator.md: says where the context stands and that the latest message on a part holds
- packages/orchestration/roles/project.md: the same for project and role agents
- packages/orchestration/src/context-extension.ts: puts the stable part in the system prompt, sends the whole or the changes as a message, and restores the whole after a compaction
- packages/orchestration/src/context-message.ts: new; renders the message, the per-part and per-ticket differences, and the printed text
- packages/orchestration/src/context.ts: returns the stable part and the changing parts apart, with times instead of durations
- packages/orchestration/src/coordinator-commands.ts: `context` takes `--parts` and the usage line says so
- packages/orchestration/src/decision-context.ts: says `open since <time>`
- packages/orchestration/src/orchestration.ts: `coordinator.checkoutContext` returns the printed text of both parts, and the header comment no longer says "on every turn"
- packages/orchestration/src/silent-end.ts: the comment says the context names a broken state while it is so
- packages/orchestration/src/silent.ts: the comment names the `### Silent` part
- packages/orchestration/test/context.test.ts: covers the stable system prompt, the changes-only messages, marks, hidden secrets, cancelled turns, compaction, restart and failure
- packages/orchestration/test/coordinator.test.ts: expects the new usage line, and pins `--parts` to `context` alone
- packages/orchestration/test/decisions.test.ts: expects `open since` and the new headings
- packages/orchestration/test/job-states.test.ts: expects jobs `since <time>`
- packages/orchestration/test/project-agents.test.ts: expects the new headings, quoting and usage line
- packages/orchestration/test/role-agents.test.ts: expects the new headings and quoting
- packages/orchestration/test/silent.test.ts: reads the quoted `### Silent` part
- packages/projects/docs/commands/projects.md: says the coordinator's context holds the projects block
- packages/session/docs/session.md: names the `### session` part
- spec/features/AR0856-the-coordinator-and-project-agents-write-their-whole-conversation-to-the-prompt/findings.md: new; F1, F2 and F3
- spec/roadmap.md: entries 25, 27, 96, 37, 41 and AR0127 describe the context as it now arrives
- test/structure.test.ts: raises the `core`, `core/testing` and orchestration line budgets

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2338/2411 passed.

## Left open

- Deferred (client summary): F1. A usage window at or over limits.warnAt changes the models lines on every turn
- Deferred (client summary): F2. The fake agent's conversation is a part with its own job inside fake-agent.ts
- Deferred (client summary): F3. A raw secret can match across a JSON escape and break `coordinator context --parts`
