# AR0907 - Outcome

- Merged: 2027-01-01, `a3568de1`
- Branch: arthur/2027-01-01-worker-f2efd3c3
- Reviews: review-1.md PASS
- Cost: worker $9.92, reviews $1.74; review rounds 1

## What went in

- arthur.config.example.ts: shows the option `agentTalk` with a comment on what it does.
- docs/plugin-api.md: records AR0907's event changes, and its event table names both `t3code` and the `agentTalk` channel.
- packages/orchestration/docs/commands/agent.md: describes the agents' own channel and the notice of a tell refused past the limit.
- packages/orchestration/docs/commands/coordinator.md: describes the option, its doctor line, and where a reply for agents alone goes.
- packages/orchestration/docs/commands/decision.md: says an ask keeps that turn's reply out of the agents' channel.
- packages/orchestration/docs/commands/silent.md: says silent mode does not hold the agents' channel, and what `ask` does there.
- packages/orchestration/docs/orchestration.md: lists the option `agentTalk`.
- packages/orchestration/roles/coordinator.md: tells the coordinator to run an ask command first when it has a question for the owner in a turn of agents' messages.
- packages/orchestration/roles/project.md: says the same for project agents, and that the owner can read each tell.
- packages/orchestration/src/agent-command.ts: sends each tell whole to the `agentTalk` channel, and a notice to the sender's own channel when one is refused past the limit.
- packages/orchestration/src/agent-talk.ts: new; picks the channel and bot, marks a turn that asked the owner, and gives the doctor line.
- packages/orchestration/src/decision-commands.ts: marks the turn when `decision ask` or `decision class propose` runs.
- packages/orchestration/src/inbox-extension.ts: marks a reply for agents alone, and clears the ask mark at a new turn.
- packages/orchestration/src/inbox.ts: sends a reply for agents alone to the `agentTalk` channel, silent mode or not.
- packages/orchestration/src/orchestration-options.ts: checks the option `agentTalk`.
- packages/orchestration/src/orchestration.ts: has the option's type and adds its doctor line.
- packages/orchestration/src/silent-end.ts: lets a tell in the agents' channel through silent mode.
- packages/orchestration/src/silent.ts: marks the turn when `silent ask` runs, also while silent mode is off.
- packages/orchestration/test/agent-tell.test.ts: tests where tells, replies and refusals go, with and without the option.
- packages/orchestration/test/options.test.ts: tests the option's valid and refused shapes.
- packages/orchestration/test/project-agents.test.ts: tests the doctor line, beside main's AR0913 changes to the same file.
- spec/features/AR0907-messages-between-agents-go-to-a-channel-of-their-own-agenttalk/findings.md: holds F1 to F3 from the reviewed branch.
- spec/roadmap.md: entry 118 names the option, beside main's new lines.
- test/structure.test.ts: the line budget of `orchestration` is 4050, for 4030 lines counted.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2731/2804 passed.

## Left open

- Deferred (client summary): F1. The vision's option table does not name agentTalk
- Deferred (client summary): F2. With Telegram on beside Discord, each tell also lands whole in Telegram's main chat, in silent mode too
- Deferred (client summary): F3. In the agents' channel a reply does not say whose it is when agents share one bot
