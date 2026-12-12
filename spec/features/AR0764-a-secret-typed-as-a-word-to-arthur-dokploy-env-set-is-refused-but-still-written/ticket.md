# AR0764 - A secret typed as a word to arthur dokploy env set is refused, but still written to the event log, the activity log and /log replies

```json
{
  "id": "AR0764",
  "title": "A secret typed as a word to arthur dokploy env set is refused, but still written to the event log, the activity log and /log replies",
  "date": "2026-12-11"
}
```

## Description

`arthur dokploy env <app> set <NAME> <value>` refuses a value typed as a word, yet the core logs every command's words, so that value still lands in the event log, the activity log and `/log` replies on the channels. This ticket lets a command say how many of its leading words are logged, and makes dokploy's `env` command log only up to the variable's name.

## Goal

One typo puts a production secret into a log file and into a `/log` reply sent to the owner's chat. The styleguide says a secret's value is never printed.

Evidence:
- `packages/core/src/cli.ts:50`: after every command, refused or not, the core appends `command-ran` with the full `args`.
- `packages/activity/src/activity-line.ts:44`: the activity line writes those `args` as they are, so they reach the day files and `/log` replies on the channels.
- `packages/dokploy/src/dokploy-env.ts:28`: a value given as a word is refused before any request.
- `packages/dokploy/test/dokploy-setup.test.ts:259-265`: the test asserts the refused secret sits in `events.jsonl`: `["env", <app>, "set", "OTHER", "s3cr3tAsWord"]`. It pins the leak as expected behaviour.
- `packages/dokploy/docs/commands/dokploy.md:75`: the doc admits the leak and tells the owner to replace such a secret.
- AR0759 F1, deferred (client summary); no other ticket covers it.

- Kind: security

## Done means

- A registered command may set one optional field on `Command` that keeps only a set number of its leading words in `command-ran`; registration checks it as it checks `inJob`.
- dokploy's `env` command keeps the words up to the variable's name: `arthur dokploy env <app> set OTHER s3cr3tAsWord` leaves `s3cr3tAsWord` in no line of `events.jsonl` nor of the activity day file.
- `packages/dokploy/test/dokploy-setup.test.ts:265` asserts the word is in no log line; it fails on main today and passes after the change. A core test shows a command without the field still logs all its words.
- The parenthesis in `packages/dokploy/docs/commands/dokploy.md:75` no longer says the value is logged.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/core/src/commands.ts` and `packages/core/src/cli.ts`: the optional field, its check, and the cut in `command-ran`.
- `packages/dokploy/src/` (the `env` command's registration): set the field.
- `packages/dokploy/test/dokploy-setup.test.ts`, `packages/dokploy/docs/commands/dokploy.md`: as above.

Out:
- Cleaning lines already written.
- The read of an open standard input that never ends (AR0759 F2).

## Decisions

- 2026-12-11: Source: audit spec/quality/2026-12-11.md
- 2026-12-11: Source: F1 of AR0759
- 2026-12-11: Ticket approved by the owner: AR0764, a mistyped dokploy secret is kept out of every log; the owner: "AR-D762 yes, AR-D763 yes" (AR-D763)
- 2026-12-11: Merge a ticket once its review passed, without asking the owner; pre-approved by policy (AR-D218)
- 2026-12-12: Merge AR0764 into main; the owner: "AR-D768 yes" (AR-D768)
- 2026-12-12: Log 3 words of arthur dokploy env, the recommended option: no variable name in the log, both typo shapes closed; done in a follow-up ticket after the AR0764 merge; the owner: "AR-D766 yes" (AR-D766)
