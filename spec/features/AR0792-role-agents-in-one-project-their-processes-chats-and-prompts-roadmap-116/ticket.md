# AR0792 - Role agents in one project: their processes, chats and prompts (roadmap 116)

```json
{
  "id": "AR0792",
  "title": "Role agents in one project: their processes, chats and prompts (roadmap 116)",
  "date": "2026-12-14"
}
```

## Description

A project with its own agent has one chat place: every kind of work (the app, the landing page, the marketing) is talked over in one channel with one agent. After this ticket a project's file may name role agents beside its lead, `orchestration.project({ chat, agents: { marketing: { chat } } })`, each one more supervised `omp` with its own chat place (on Discord, its own channel), its own session, folder and tmux session, and the role text that says what each agent may do. Roadmap entry 116, from the AR0214 plan the owner approved on 2026-12-13 (AR-D775).

## Goal

The owner, 2026-12-14, wants one of his projects split into a development channel and a marketing channel, grouped under one Discord category. Discord categories need no change in Arthur (a channel is named by its id, which a move or a rename keeps), but a second channel with its own agent is roadmap 116, which has no ticket yet. The detail is in `spec/roadmap.md`, entry 116, and the AR0214 plan.

- Kind: feat

## Done means

- Everything entry 116 of `spec/roadmap.md` lists under Delivers and Done means, tested as it says, its refusals and edge cases included.
- The line budget raises it names (orchestration about +120, session about +15) are recorded in this ticket's Decisions as the owner's decision before the merge.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- What entry 116 names: orchestration (the `agents` key, the processes, the role, the commands and their docs), session, `roles/project.md`.

Out:
- Entries 117 to 121 (who owns a job, agents talking, questions, group places, the daily cap): their own tickets.
- The owner's own project file: the coordinator adds the `agents` key after the merge, on the owner's word.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0792, role agents in one project (roadmap 116), on Fable, budget $13.62; the owner: "AR-D816 1" (AR-D816)
- 2026-12-14: AR0792 total budget raised to $35: it finishes entry 116, its tests and docs, commits, runs check, test and mutate on its tip and goes to review; the owner: "AR-D818 1" (AR-D818)
- 2026-12-16: AR0792 total budget raised to $50: it commits its work, finishes the role text, tests and docs, runs the checks and goes to review; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D822)
- 2026-12-16: AR0792 total budget raised to $65: it commits first, finishes the role text, tests and docs, runs the checks and goes to review; the owner: "AR-D837 1" (AR-D837)
- 2026-12-16: AR0792 total budget raised to $78: it adds the two test rows, runs the checks and goes to review; the owner: "AR-D847 1, AR-D845 1, AR-D841 1, AR-D840 1, AR-D839 1, AR-D842 1" (AR-D840)
- 2026-12-16: Line budgets raised for entry 116: orchestration 3336 -> 3456 (+120), session 1049 -> 1064 (+15); `orchestration.ts` in the yellow zone (202 lines); recorded by the coordinator from the worker's report, for the owner to see with the merge question.
- 2026-12-17: Line budgets measured from main (ab981c9c) after merging it into the branch: orchestration 3476 -> 3542 (+66), session 1049 -> 1062 (+13), the structure test's measured numbers; recorded by the coordinator from the worker's report.
- 2026-12-17: Merge AR0792 (role agents in one project, roadmap 116) into main once CI passes; the owner: "AR-D862 1" (AR-D862)
