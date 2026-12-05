# AR0759 - arthur dokploy env set writes the secret value into the event log, the activity log and /log replies

```json
{
  "id": "AR0759",
  "title": "arthur dokploy env set writes the secret value into the event log, the activity log and /log replies",
  "date": "2026-12-04",
  "budget": 5
}
```

## Description

`arthur dokploy env <app> set <NAME> <value>` takes the secret as a word on the command line, so Arthur's event log, the activity day files and every `/log` reply keep it in plain text. After this ticket the value is read from standard input, and no log line ever carries it.

## Goal

A client app's secret set through Arthur lands in a log file that is never pruned. Any `/log` or `arthur log` then shows it in plain text, although the command's doc and the coordinator's role say the value is never printed.

Evidence (audit 2026-12-04):

- `packages/core/src/cli.ts:50`: every command run outside a job logs `command-ran` with its full `args`. For `arthur dokploy env <app> set <NAME> <value>` the value is one of those words.
- `packages/core/src/host.ts:60,104`: `hide` replaces only the values of the env file and of the plugins' variables. A value set on a Dokploy app is neither, so it is written as typed.
- `packages/activity/src/activity-line.ts:44`: the text of a `command-ran` line is its arguments joined; `line()` on `dokploy env shop-web set STRIPE_SECRET_KEY sk_live_51Hxyz0123456789` returned `"env shop-web set STRIPE_SECRET_KEY sk_live_51Hxyz0123456789 (exit 0)"`.
- `packages/activity/src/log-command.ts:14,68-83`: `dokploy` is not in `READ_ONLY`, so `/log` sends that line to the chat by default and `arthur log` prints it.
- Nothing in `event-log.ts`, `events.ts` or `manage/src/cleanup.ts` prunes `events.jsonl`; the activity day files keep it 90 days.
- `packages/dokploy/docs/commands/dokploy.md:33` says "The command never prints the value"; `packages/orchestration/roles/coordinator.md:49` says never print an env value.

- Kind: security

## Done means

- `arthur dokploy env <app> set <NAME>` reads the value from standard input; a value given as an extra word is refused with a line that says to pipe it in, and nothing is sent to Dokploy.
- A dokploy test runs `env set` with the value on standard input and asserts the app gets that value while the `command-ran` args hold only `env <app> set <NAME>`; it fails on today's code.
- A test asserts the refusal of a value given as a word.
- `dokploy.md`, the command's usage line and the coordinator role's line describe the standard-input form; `npm run check` and `npm test` pass.

## Scope

In:
- `packages/dokploy/src/`: the `env set` command reads its value from standard input.
- `packages/dokploy/test/`: the tests above.
- `packages/dokploy/docs/commands/dokploy.md`: the usage and the places that hold the value.
- `packages/orchestration/roles/coordinator.md`: the `env set` line.

Out:
- Redacting `command-ran` arguments in general.
- Cleaning log lines written before this ticket.

## Decisions

- 2026-12-04: Source: audit spec/quality/2026-12-04.md
- 2026-12-05: Ticket approved by the owner: arthur dokploy env set writes the secret value into the event log, the activity log and /log replies; the owner: "AR-D751 yes" (AR-D751)
