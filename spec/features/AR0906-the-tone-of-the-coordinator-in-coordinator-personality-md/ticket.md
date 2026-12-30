# AR0906 - The tone of the coordinator, in coordinator.personality.md

```json
{
  "id": "AR0906",
  "title": "The tone of the coordinator, in coordinator.personality.md",
  "date": "2026-12-30"
}
```

## Description

The coordinator gets a tone of its own: a chief of staff, calm and brief. It is text only, read last in its prompt, below every rule.

## Goal

The owner can tell by the tone which agent writes. This is the part of T2 of the approved plan of AR0901 (`spec/features/AR0901-plan-each-agent-its-own-discord-bot-and-tone-and-fewer-agent-to-agent-messages/plan.md`) that lives in this repository; the texts of a project's agents belong to that project.

- Kind: docs

## Done means

- `.agents/arthur/roles/coordinator.personality.md` holds the coordinator's text of the plan's section "Personality files (T2)", word for word.
- `arthur roles` lists the file for the coordinator, and `arthur coordinator context` ends its role part with it.
- `npm run check` and `npm test` pass.

## Scope

In:
- `.agents/arthur/roles/coordinator.personality.md`: new.

Out:
- Every role and criteria file; `packages/`.

## Decisions

- 2026-12-30: Source: T2 of the AR0901 plan (plan.md at 4760ebf9), approved by the owner with its texts (AR-D995).
- 2026-12-30: The owner, on approving the plan (AR-D995): "do not merge the personality texts or the role change from T4 between an AR0903 eval measurement and the one it is compared with, so each result has one cause." So this ticket does not start, and does not merge, while a measurement of AR0903 waits for its comparison; the coordinator starts it in a gap that AR0903's plan names.
- 2026-12-30: Ticket approved by the owner: AR0906, the tone of the coordinator, budget $5.21, only in a gap between compared AR0903 measurements; the owner: "D1002 1, AR-D1003 1, AR-D1004 1" (AR-D1003)
