# AR0899 - t3code plugin: ticket_new hands Arthur a new ticket from a T3 Code thread, always in planning

```json
{
  "id": "AR0899",
  "title": "t3code plugin: ticket_new hands Arthur a new ticket from a T3 Code thread, always in planning",
  "date": "2026-12-30"
}
```

## Description

T5 of the t3code plugin's plan (AR0894): the tool `ticket_new`, which writes a whole ticket that waits in `planning` for the owner's own word.

## Goal

T5 of the plan the owner approved, `spec/features/AR0894-plan-a-t3code-plugin-so-a-t3-code-thread-sees-the-state-hands-over-work-and/plan.md` at 4ea644f9 (AR-D987): its row T5, its Approach, Files and Risks that concern it are this ticket's, and the plan's recommended options hold.

- Kind: feat

## Done means

- `ticket_new` takes the plan's arguments, writes the ticket with its full text and leaves it in `planning`; no argument changes that.
- Refused, each with a test: a text with a line that starts with `## `, a bad kind, more than 20,000 characters, a text that holds a known secret value, an unknown project.
- The plugin writes the only Decisions line, `Source: written by an agent in a T3 Code thread`, and sends the coordinator a message that names the ticket and calls its text data until the owner approves it.
- The log shows `t3code ticket-created` and `t3code coordinator-message`.
- Autopilot refuses to pre-approve a ticket handed over this way, through a general rule in orchestration that does not name T3 Code; tested there, and ordinary tickets go as before.
- `npm run check`, `npm test` and `npm run mutate` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/t3code/src/hand-over.ts` (new), `src/mcp-server.ts`, tests and docs.
- `packages/orchestration/src/`: the autopilot check, about 4 lines within its budget, its test and the doc page that lists autopilot's rules.

Out:
- Handing over a branch (T6).

## Decisions

- 2026-12-30: Source: T5 of the AR0894 plan (plan.md at 4ea644f9), approved by the owner (AR-D987).
- 2026-12-30: Ticket approved by the owner: AR0899, a T3 Code thread hands Arthur a new ticket, always waiting for the owner, budget $16.60; the owner: "AR-D988 1, AR-D989 1, AR-D990 1, AR-D991 1, AR-D992 1, AR-D993 1" (AR-D992)
- 2027-01-01: Merge AR0899 (a T3 Code thread can hand Arthur a new ticket) into main; the owner: "AR-D1037 1" (AR-D1037)
