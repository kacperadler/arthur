# AR0898 - t3code plugin: the board as a view inside a Claude or Codex thread of T3 Code

```json
{
  "id": "AR0898",
  "title": "t3code plugin: the board as a view inside a Claude or Codex thread of T3 Code",
  "date": "2026-12-30"
}
```

## Description

T4 of the t3code plugin's plan (AR0894): the `board` tool also names an MCP App view, which T3 Code shows in Claude and Codex threads; an OMP thread keeps getting the text.

## Goal

T4 of the plan the owner approved, `spec/features/AR0894-plan-a-t3code-plugin-so-a-t3-code-thread-sees-the-state-hands-over-work-and/plan.md` at 4ea644f9 (AR-D987): its row T4, its Approach, Files and Risks that concern it are this ticket's, and the plan's recommended options hold.

- Kind: feat

## Done means

- The view is served as a `ui://` resource of type `text/html;profile=mcp-app`, one static page with no network access, as the MCP Apps specification of 2026-01-26 describes it.
- A ticket title that holds HTML shows as plain text.
- A client without support for views gets the same text answer as before.
- The worker writes in the docs how the owner sees it in a Claude thread; he looks at it there after the merge.
- `npm run check`, `npm test` and `npm run mutate` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/t3code/src/board-view.ts` (new), `src/mcp-server.ts`, `src/read-tools.ts`, tests and docs.

Out:
- Views for other tools; anything that writes.

## Decisions

- 2026-12-30: Source: T4 of the AR0894 plan (plan.md at 4ea644f9), approved by the owner (AR-D987).
- 2026-12-30: Ticket approved by the owner: AR0898, the board as a view inside a Claude or Codex thread, budget $16.60; the owner: "AR-D988 1, AR-D989 1, AR-D990 1, AR-D991 1, AR-D992 1, AR-D993 1" (AR-D991)
