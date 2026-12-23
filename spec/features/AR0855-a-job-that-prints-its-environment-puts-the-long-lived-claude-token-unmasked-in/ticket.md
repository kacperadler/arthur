# AR0855 - A job that prints its environment puts the long-lived Claude token unmasked in its log, and a message that quotes it goes to the channels

```json
{
  "id": "AR0855",
  "title": "A job that prints its environment puts the long-lived Claude token unmasked in its log, and a message that quotes it goes to the channels",
  "date": "2026-12-23"
}
```

## Description

With `CLAUDE_CODE_OAUTH_TOKEN` in the service's environment (AR0825), a job that prints its environment writes the token as it is into its log, and a final message or question that quotes it goes on to the channels. Arthur then shows the variable's name in place of the value, as it does for every value of the env file.

## Goal

AR0825's finding F1 (security). `packages/core/src/host.ts:60` and `packages/core/src/wrapper.ts:66` build what is masked with `envFileNames`, from the env file and the plugins' `...Env` values only; `CLAUDE_CODE_OAUTH_TOKEN` comes from `~/.config/arthur.env`, which neither reads, so its value passes unmasked. The token is valid for a year and uses the owner's Claude subscription, so the owner waits with setting it until this is merged.

- Kind: security

## Done means

- With `CLAUDE_CODE_OAUTH_TOKEN` set in the environment of `arthur run` or of a job's wrapper, its value never appears in a job's log, result, reason, an event or a channel message Arthur writes: the variable's name stands in its place.
- `packages/core/test/wrapper.test.ts` and the host's test each get a test with a made-up token that fails before the change and passes after: a fake agent prints its environment and quotes the token in its final message.
- With the variable unset or empty, nothing changes.
- `docs/deploy.md` no longer says that Arthur does not mask this token.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/core/src/host.ts`, `packages/core/src/wrapper.ts`, and `packages/core/src/secret-names.ts` if the one name lives there.
- Their tests in `packages/core/test/`.
- `docs/deploy.md`, the threat model's line on this token.

Out:
- The sandbox, what a job may read, and removing the token from a job's environment: `claude -p` needs it there.
- A model provider's keys in the environment (`ANTHROPIC_API_KEY` and the like): `arthur doctor` already warns of them.
- What an agent sends anywhere by itself.

## Decisions

- 2026-12-23: Source: AR0825's finding F1, by its worker 2026-12-23-worker-6fe09877.
- 2026-12-23: Ticket approved by the owner: AR0855, the long-lived Claude token is masked in job logs, events and channel messages, budget $8.64; the owner: "AR-D916 yes" (AR-D916)
