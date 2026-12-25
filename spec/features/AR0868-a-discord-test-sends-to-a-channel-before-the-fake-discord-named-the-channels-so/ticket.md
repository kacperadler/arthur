# AR0868 - A discord test sends to a channel before the fake Discord named the channels, so it fails now and then and undoes a merge

```json
{
  "id": "AR0868",
  "title": "A discord test sends to a channel before the fake Discord named the channels, so it fails now and then and undoes a merge",
  "date": "2026-12-25"
}
```

## Description

The test "a reply or notice the outbox cannot take goes to Discord directly, whole and in order, with one line on stderr" in `packages/discord/test/discord.test.ts` sends a message to a project's channel as soon as the bot identified, which can be before the fake Discord named the server's channels. The message then goes to the main channel and the test fails, so a merge that has nothing to do with Discord is undone. After this ticket the test waits until the channels are known.

## Goal

A merge must not fail on a test that has nothing to do with it. Evidence, 2026-12-25: the merge of AR0854, which changes only diagrams and docs, was undone by `npm test` at `packages/discord/test/discord.test.ts:219`: the third message, "To the shop.", went to channel `1300000000000000003` (`MAIN`) and not `1300000000000000004` (`PROJECT`). GitHub's checks had passed the same branch. The test was already on the coordinator's list of tests that fail now and then.

[INFERENCE, read from the code, not reproduced] Line 210 waits for `api.sent(2).length === 1`, the bot's Identify. The channels arrive after it, in `GUILD_CREATE` (`packages/discord/src/receive.ts:139`). A direct send while they are unknown goes to the main channel (`packages/discord/src/outbox.ts:78`).

- Kind: test

## Done means

- The test waits until the plugin knows the server's channels before it sends to `PROJECT`. With `GUILD_CREATE` held back in the fake for a moment, the old wait fails and the new one passes: shown once, said in the final message.
- Every other test in `packages/discord/test/` that waits only for "identified" and then sends to a channel by its place, by a path that does not wait for the channels itself, gets the same wait, or the final message says there is none.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/discord/test/discord.test.ts`, and `packages/discord/test/fake-discord.ts` if the wait needs it.
- The other test files of `packages/discord/test/` the second line of Done means finds.

Out:
- `packages/discord/src/`: that a direct send goes to the main channel while the channels are unknown. It happens only when the outbox folder cannot be written and the gateway is not ready yet; a finding if the worker sees it as a defect.

## Decisions

- 2026-12-25: Source: the coordinator, from the undone merge of AR0854; nothing starts until the owner approves it.
- 2026-12-25: Ticket approved by the owner: AR0868, a Discord test waits for the channels before it sends, budget $4.53; the owner: "AR-D933 yes" (AR-D933)
