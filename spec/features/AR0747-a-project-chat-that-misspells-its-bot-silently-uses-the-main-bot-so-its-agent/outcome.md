# AR0747 - Outcome

- Merged: 2026-12-30, `9f8c4947`
- Branch: arthur/2026-12-29-worker-f2f38913
- Reviews: review-1.md PASS
- Cost: worker $5.44, reviews $1.27; review rounds 1

## What went in

- packages/telegram/src/telegram.ts: gives a critical doctor line for each chat naming an unknown bot; topics lines cover existing bots only
- packages/discord/src/discord-doctor.ts: adds `unknownBots`, the same critical line for discord chats
- packages/discord/src/discord.ts: adds those lines to the plugin's doctor answer
- packages/orchestration/src/orchestration.ts: comment only, says what channels read `orchestration.chats` for
- packages/telegram/test/telegram.test.ts: asserts the critical line, its fix, and no such line when only named bots exist
- packages/discord/test/discord.test.ts: new doctor test for unknown, existing, unnamed and other-plugin chats
- packages/telegram/docs/telegram.md: describes the critical line and its fix
- packages/discord/docs/discord.md: describes the critical line and its fix
- packages/orchestration/docs/commands/coordinator.md: says the channel plugin refuses a chat with an unknown bot
- docs/plugin-api.md: lists discord as a reader of `orchestration.chats`
- spec/roadmap.md: records the refusal in the Discord and project agent entries

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2508/2581 passed.

## Left open

- Findings: none; no findings.md on this ticket.
