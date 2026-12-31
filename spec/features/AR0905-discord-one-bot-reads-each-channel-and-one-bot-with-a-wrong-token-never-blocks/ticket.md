# AR0905 - Discord: one bot reads each channel, and one bot with a wrong token never blocks the others

```json
{
  "id": "AR0905",
  "title": "Discord: one bot reads each channel, and one bot with a wrong token never blocks the others",
  "date": "2026-12-30"
}
```

## Description

Several Discord bots can share one server safely, so each agent can have its own. Today two bots that see one channel both pass a message on, and one bot with a wrong token stops the messages of all bots.

## Goal

Every message of the owner is read once, by the right agent, whatever the Discord permissions allow, and a broken bot stops only itself. This is T1 of the approved plan of AR0901 (`spec/features/AR0901-plan-each-agent-its-own-discord-bot-and-tone-and-fewer-agent-to-agent-messages/plan.md`); its sections "Bots: what happens today", "One reader per channel", Files, Risks and How to test bind this ticket. Read them first.

- Kind: feat

## Done means

- One rule in code says which bot reads a channel: the main channel belongs to the coordinator's bot, a channel an agent's chat names belongs to that chat's bot, any other channel to the coordinator's bot. A message seen by two bots is heard once, by the right agent; a typed or picked `/command` runs once, for the agent of its channel.
- An agent's channel that is also its bot's main channel reaches the agent.
- An agent's bot that cannot see its own channel: the coordinator's bot reads it, and `arthur doctor` names the bot and the channel.
- A message or command one bot heard is not read again by another bot after a restart.
- One bot with a wrong token: the messages of the other bots go out, and one notice names the variable, never the token.
- `arthur doctor` expects the owner plus the bots configured on that server: three bots and the owner are `ok`, one member more is `missing`.
- With one bot, today's tests pass unchanged but for the doctor's wording.
- Each point has a test with two bots on the fake Discord that fails without the change. `packages/discord/docs/discord.md` describes several bots in one server, with the owner's steps from the plan.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/discord/`: the files the plan lists for T1, `reader.ts` and `seen.ts` new.
- `test/structure.test.ts`: the line budget of `discord`, 1100 to 1200.

Out:
- `packages/telegram/`, and the routing in `packages/orchestration/src/sessions.ts`.
- The config, the bots and their tokens (T3 of the plan).

## Decisions

- 2026-12-30: Source: T1 of the AR0901 plan (plan.md at 4760ebf9), approved by the owner (AR-D995), the line budget of 1200 included.
- 2026-12-30: Ticket approved by the owner: AR0905, one bot reads each Discord channel and a broken bot stops only itself, budget $16.60; the owner: "AR-D1002 1" (AR-D1002)
- 2026-12-31: Line budget: `discord` goes from 1081 to 1200 (`test/structure.test.ts`), approved by the owner with the AR0901 plan (AR-D995).
