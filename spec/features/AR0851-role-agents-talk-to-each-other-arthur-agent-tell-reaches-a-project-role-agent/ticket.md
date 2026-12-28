# AR0851 - Role agents talk to each other: arthur agent tell reaches a project role agent, with a hop limit (roadmap 118)

```json
{
  "id": "AR0851",
  "title": "Role agents talk to each other: arthur agent tell reaches a project role agent, with a hop limit (roadmap 118)",
  "date": "2026-12-21"
}
```

## Description

A project's role agent (roadmap 116, AR0792) can tell the coordinator and its lead with `arthur agent tell`, but nobody can tell it: the command refuses `<project>/<agent>`. After this ticket `arthur agent tell` reaches `<project>/<agent>`, and each tell carries a hop count that stops a loop at the fifth hop. Roadmap entry 118, from the AR0214 plan the owner approved on 2026-12-13 (AR-D775).

## Goal

On 2026-12-21 a project's marketing role agent reported that it could not read analytics or per-ad numbers; the coordinator's answer could not reach it: `arthur agent tell <project>/marketing '...'` printed `arthur agent tell: refused: no agent <project>/marketing; agents: coordinator, <project>`, and the project's lead, asked to pass it on, hit the same refusal. The detail is in `spec/roadmap.md`, entry 118, and the AR0214 plan.

- Kind: feat

## Done means

- Everything entry 118 of `spec/roadmap.md` lists under Delivers and Done means, tested as it says, its refusals and edge cases included: a tell to `<project>/<agent>` reaches that agent marked `[from <sender>]`; two agents telling each other pass hops 1 to 4 and the fifth is refused, naming the chain; a turn holding an owner's or Arthur's message starts again at 1; an agent that is down gets the tell once it is up; an unknown agent is refused, naming those that exist; a tell queued for an agent removed since reaches its lead (117).
- `agent-told` is in the activity plugin's logged events.
- The line budget raise it names (orchestration about +60) is recorded in this ticket's Decisions as the owner's decision before the merge.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- What entry 118 names: orchestration (`arthur agent tell`, its doc page, the role text) and activity (`agent-told` logged).

Out:
- Entries 119 to 121 (questions with answers, group places, the daily cap): their own tickets later.

## Decisions
- 2026-12-25: Ticket approved by the owner: AR0851, arthur agent tell reaches a role agent, hop limit 4 (roadmap 118), budget $16.60; the owner: "AR-D910 yes" (AR-D910)
- 2026-12-27: Line budget of `orchestration` raised from 3756 to 3802 lines (`test/structure.test.ts`), 46 more, within the about +60 this ticket named when the owner approved it (AR-D910): a tell to a role agent, its hop limit and its notice.
- 2026-12-28: Merge AR0851 (role agents tell each other, the fifth message in a row is refused) into main; the owner: "AR-D952 yes" (AR-D952)
