# AR0905 - Outcome

- Merged: 2026-12-31, `0611e87c`
- Branch: arthur/2026-12-31-worker-7bfc6d4c
- Reviews: review-1.md PASS
- Cost: worker $15.31, reviews $2.00; review rounds 1

## What went in

- arthur.config.example.ts: a comment shows how to add an agent's own Discord bot.
- docs/deploy.md: the Discord server's members are you and Arthur's bots.
- docs/plugin-api.md: discord also reads `orchestration.chats` to decide which bot reads a channel.
- packages/discord/docs/discord.md: describes several bots in one server, the steps to add one, and the new queue, doctor and 401 behaviour.
- packages/discord/src/discord-doctor.ts: counts the configured bots as members and gives each chat a line on its bot and channel.
- packages/discord/src/discord-options.ts: describes `channelIdEnv` as the bot's own main channel.
- packages/discord/src/discord.ts: wires the reader rule, the shared marks and one queue per bot; a bot that ended leaves its channels to the coordinator's bot.
- packages/discord/src/gateway.ts: a 401 ends the bot's connection with one line naming the variable.
- packages/discord/src/interaction.ts: a picked command acts on the channel's agent, also in a channel hidden from the bot.
- packages/discord/src/media-in.ts: uses the package's shared `record` helper.
- packages/discord/src/outbox.ts: sends one bot's messages under its own lock; a 401 waits; gives that bot's stuck line.
- packages/discord/src/reader.ts: new; which bot reads a channel, and what its messages and commands carry.
- packages/discord/src/receive.ts: hears only the bot's own channels, follows hidden ones, and reads the backlog of a channel it takes over.
- packages/discord/src/rest.ts: exports the shared `record` helper.
- packages/discord/src/seen.ts: new; the heard marks shared by every bot, in the same `seen.json` format.
- packages/discord/test/discord.test.ts: the two-bot test gives each bot its channel; a new test covers a forwarded sticker.
- packages/discord/test/fake-discord.ts: the fake handles three bots, hidden channels, bots not on the server, and `with_counts`.
- packages/discord/test/fake-shapes.test.ts: also checks a hidden channel and its 403.
- packages/discord/test/outbox.test.ts: new; one bot's queue alone.
- packages/discord/test/reader.test.ts: new; the reader rule alone.
- packages/discord/test/seen.test.ts: new; the heard marks alone.
- packages/discord/test/several-bots.test.ts: new; each Done means point with two bots, and the doctor with three.
- packages/orchestration/docs/commands/coordinator.md: says how an agent's messages and commands reach it on Discord.
- packages/orchestration/src/orchestration.ts: a comment names discord's use of the chats.
- spec/features/AR0905-discord-one-bot-reads-each-channel-and-one-bot-with-a-wrong-token-never-blocks/findings.md: new; F1 and F2.
- spec/roadmap.md: entry 89 gains AR0905, and the lines it made stale are corrected.
- test/structure.test.ts: the `discord` line budget is 1200.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2590/2663 passed.

## Left open

- Deferred (client summary): F1. On Telegram one bot's waiting message still holds every bot's
- Deferred (client summary): F2. When the coordinator's own Discord bot has the wrong token, nothing on Discord says so
- Deferred (client summary): F3. a bot whose connection ended for good sends a project's messages to its main channel, with one bot too
- Deferred (client summary): F4. a stop can lose a message when its channel changes bots at that moment
