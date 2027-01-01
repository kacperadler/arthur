# AR0927 - An agent can still start a worker without a ticket through arthur schedule add

```json
{
  "id": "AR0927",
  "title": "An agent can still start a worker without a ticket through arthur schedule add",
  "date": "2027-01-01"
}
```

## Description

AR0913 refuses a worker without a ticket when an agent starts it with `arthur spawn`. The same agent can still add a schedule entry that starts one, since `arthur run` makes that spawn later, in no agent's session. `arthur schedule add` gets the same refusal.

## Goal

No paid work without the owner's approval, held by code, as AR0913 and T7 of the AR0903 plan ask.

- Kind: security

Evidence (F1 of AR0913, read in the code by its worker and again by the coordinator, not run):
- `packages/schedule/src/schedule-command.ts`, `add`: `--task` writes an entry of any kind, `worker` when `--kind` is left out; neither the kind nor a ticket is checked, and the entry does not say who added it.
- `packages/schedule/src/sweep.ts`, `start`: `arthur run` spawns it with `host.jobs.spawn({ task, kind, project })`, where AR0913's check sees no agent's session.
- No entry of this kind is in the owner's schedule file today; every one there is a message.

## Done means

- `arthur schedule add <id> <at> --task <text>` of kind `worker`, named or left out, whose task names no file in a ticket's folder on a `Ticket:` line, is refused in the coordinator's session, a project agent's and a role agent's, before the file is changed, with a reason that says what to do. Who runs it comes from the provided name `actor`.
- The same command in the owner's own terminal adds the entry; an entry with a `Ticket:` line, one of another kind, one with a message, and the entries of the config and of other plugins are unchanged.
- An entry with a ticket is still held, when it starts, to the check that the ticket is approved; a test shows it.
- A test per session type, each failing when the rule is removed.
- The doc page of `arthur schedule` states the rule, and `packages/orchestration/docs/commands/coordinator.md` no longer calls the schedule a way round AR0913.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/schedule/src/schedule-command.ts`, its doc page and tests.
- `packages/orchestration/docs/commands/coordinator.md`: the one sentence on the gap.
- `test/structure.test.ts`: a line budget raise of `schedule`, if it is needed.

Out:
- An agent that edits the schedule file by hand: a way around on purpose, not a slip, as in AR0913.
- The sweep and the entries that exist.

## Decisions

- 2027-01-01: Source: F1 of AR0913.
- 2027-01-01: Ticket approved by the owner: AR0927, the schedule cannot start a worker without a ticket, budget $8.64; the owner: "AR-D1036 1" (AR-D1036)
- 2027-01-01: The line budget of `schedule` goes from 650 to 700: its `src/` counts 656 lines with the refusal (the worker, at 43381e76).
