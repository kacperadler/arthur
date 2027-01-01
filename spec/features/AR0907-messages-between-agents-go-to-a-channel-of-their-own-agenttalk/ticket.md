# AR0907 - Messages between agents go to a channel of their own (agentTalk)

```json
{
  "id": "AR0907",
  "title": "Messages between agents go to a channel of their own (agentTalk)",
  "date": "2026-12-30"
}
```

## Description

What agents write to each other goes to a Discord channel of its own, which the owner mutes. The channels where he talks with an agent then hold only what is for him.

## Goal

Nothing between agents lands in the owner's channels, and nothing is lost: the whole exchange stands in one place. This is T4 of the approved plan of AR0901 (`spec/features/AR0901-plan-each-agent-its-own-discord-bot-and-tone-and-fewer-agent-to-agent-messages/plan.md`); its section "Agent-to-agent messages (T4)", way D, with Files, Risks and How to test, binds this ticket. Read them first.

- Kind: feat

## Done means

- The option `agentTalk: { plugin, place }` of orchestration names the channel. Without it the events are the same as today, held by a test.
- With it, each `arthur agent tell` goes there in full, by the sender's bot; a 1000-character tell arrives whole.
- A reply to a turn that held only agents' messages goes there too. It goes to the agent's own channel when that turn ran `arthur decision ask` or `arthur silent ask`, held a message of the owner, or reached the limit of 4 messages.
- A tell refused at that limit also sends a notice to the sender's own channel.
- Silent mode does not hold this channel.
- `packages/orchestration/roles/project.md` and `coordinator.md` say in one line: to ask the owner something in such a turn, run `arthur decision ask` or `arthur silent ask` first.
- The docs and `arthur.config.example.ts` describe the option.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/orchestration/`: the files the plan lists for T4, `agent-talk.ts` new; `arthur.config.example.ts`.
- `test/structure.test.ts`: the line budget of `orchestration`, 3950 to 4050.

Out:
- `packages/discord/` and `packages/telegram/`.
- The channel itself and the option in the owner's config (T5 of the plan).

## Decisions

- 2026-12-30: Source: T4 of the AR0901 plan (plan.md at 4760ebf9), approved by the owner (AR-D995), way D, also while silent mode is on, and the line budget of 3950.
- 2026-12-30: The owner, on approving the plan (AR-D995): "do not merge the personality texts or the role change from T4 between an AR0903 eval measurement and the one it is compared with, so each result has one cause." So this ticket does not start, and does not merge, while a measurement of AR0903 waits for its comparison; the coordinator starts it in a gap that AR0903's plan names.
- 2026-12-30: Ticket approved by the owner: AR0907, messages between agents in a channel of their own, budget $16.60, only in a gap between compared AR0903 measurements; the owner: "D1002 1, AR-D1003 1, AR-D1004 1" (AR-D1004)
- 2027-01-01: Line budget of `orchestration` 3950 to 4050 (4023 lines counted): main already stood at 3950, and the 3950 above was written before that.
- 2027-01-01: Merge AR0907 (messages between agents go to a channel of their own) into main; the owner: "AR-D1041 1" (AR-D1041)
