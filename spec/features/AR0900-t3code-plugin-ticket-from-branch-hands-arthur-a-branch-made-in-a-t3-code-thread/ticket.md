# AR0900 - t3code plugin: ticket_from_branch hands Arthur a branch made in a T3 Code thread, which a worker takes over as one commit

```json
{
  "id": "AR0900",
  "title": "t3code plugin: ticket_from_branch hands Arthur a branch made in a T3 Code thread, which a worker takes over as one commit",
  "date": "2026-12-30"
}
```

## Description

T6 of the t3code plugin's plan (AR0894): the tool `ticket_from_branch`. The ticket's worker starts from main, squashes the recorded commit of the `t3/...` branch into its own branch, and the usual checks, review and merge follow.

## Goal

T6 of the plan the owner approved, `spec/features/AR0894-plan-a-t3code-plugin-so-a-t3-code-thread-sees-the-state-hands-over-work-and/plan.md` at 4ea644f9 (AR-D987): its row T6, its Approach, Files and Risks that concern it are this ticket's, and the plan's recommended options hold.

- Kind: feat

## Done means

- `ticket_from_branch` takes the arguments of `ticket_new` and `branch`, records the branch's commit in the ticket, keeps it under `refs/arthur/handover/<id>`, and leaves the ticket in `planning`.
- One test per row of the plan's branch table, with real Git in a temporary folder: the T3 worktree untouched, uncommitted changes refused naming up to 10 files, a branch not `t3/...`, unknown or with nothing ahead refused, behind main, commits that break the commit rule, the branch moving on, a second hand-over refused while the first is open, the branch deleted.
- The ref goes once the ticket is merged or dropped.
- The ticket's first step is the squash of the recorded commit, and it says its worker runs on the local machine.
- The worktree guard lets a worker run that `git merge --squash`: tried in this job, its output in the final message.
- After the merge, one real branch goes from a T3 thread through to a merge; the worker writes the steps in the docs.
- `npm run check`, `npm test` and `npm run mutate` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/t3code/src/hand-over.ts`, `src/mcp-server.ts`, tests and docs.

Out:
- Any change to delivery or to where a worker starts from; keeping the branch's single commits.

## Decisions

- 2026-12-30: Source: T6 of the AR0894 plan (plan.md at 4ea644f9), approved by the owner (AR-D987).
- 2026-12-30: Ticket approved by the owner: AR0900, a T3 Code thread hands Arthur a branch, taken in as one commit, budget $16.60; the owner: "AR-D988 1, AR-D989 1, AR-D990 1, AR-D991 1, AR-D992 1, AR-D993 1" (AR-D993)
- 2027-01-01: The line budget of `t3code` goes from 850 to 1000: the package counts about 977 lines with the branch hand-over (the worker, at 02a04568).
