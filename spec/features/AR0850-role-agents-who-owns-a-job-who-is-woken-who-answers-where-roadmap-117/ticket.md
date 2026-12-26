# AR0850 - Role agents: who owns a job, who is woken, who answers where (roadmap 117)

```json
{
  "id": "AR0850",
  "title": "Role agents: who owns a job, who is woken, who answers where (roadmap 117)",
  "date": "2026-12-21"
}
```

## Description

A role agent beside a project's lead (roadmap 116, AR0792) starts jobs, but every job's end, blocked notice and decision wake the lead, not the agent that started it. After this ticket a job is owned by the session that started it, and its end wakes that session. Roadmap entry 117, from the AR0214 plan the owner approved on 2026-12-13 (AR-D775).

## Goal

The project's role agents can follow their own jobs, and it is the base roadmap 118 needs (AR0851: `arthur agent tell` reaching a role agent, whose queued tell for a removed agent goes to its lead through 117). The detail is in `spec/roadmap.md`, entry 117, and the AR0214 plan.

- Kind: feat

## Done means

- Everything entry 117 of `spec/roadmap.md` lists under Delivers and Done means, tested as it says, its edge cases included: `arthur spawn` run in a role agent's session wakes that agent at the job's end and not the lead; the review delivery spawns after a worker owned by a role agent wakes that agent; a spawn from the terminal for a ticket with no earlier job wakes the lead; a continue keeps its owner; an owner file is never read half written.
- The line budget raise it names (orchestration about +90) is recorded in this ticket's Decisions as the owner's decision before the merge.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- What entry 117 names: orchestration (job owners, wake, context, roles) and delivery (`job` on its messages about one job).

Out:
- Entry 118 (agents telling each other): AR0851.
- Entries 119 to 121: their own tickets later.

## Decisions
- 2026-12-25: Ticket approved by the owner: AR0850, a job a role agent started wakes that agent (roadmap 117), budget $16.60; the owner: "AR-D909 yes" (AR-D909)
- 2026-12-25: Line budget of `orchestration` raised from 3651 to 3756 lines (`test/structure.test.ts`): who owns a job, and its end and question told to that owner.
- 2026-12-26: Merge AR0850 (a role agent is woken by its own jobs) into main; the owner: "AR-D938 yes" (AR-D938)
- 2026-12-26: The orchestration plugin line budget goes from 3651 to 3756 for AR0850; the owner: "AR-D937 yes" (AR-D937)
