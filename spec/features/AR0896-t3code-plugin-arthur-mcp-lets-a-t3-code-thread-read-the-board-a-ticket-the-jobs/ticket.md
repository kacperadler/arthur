# AR0896 - t3code plugin: arthur mcp lets a T3 Code thread read the board, a ticket, the jobs, a job's last lines and the open decisions

```json
{
  "id": "AR0896",
  "title": "t3code plugin: arthur mcp lets a T3 Code thread read the board, a ticket, the jobs, a job's last lines and the open decisions",
  "date": "2026-12-30",
  "machine": "local"
}
```

## Description

T2 of the t3code plugin's plan (AR0894): the new package `packages/t3code` with `arthur mcp`, an MCP server over stdio with the five read tools, its `instructions`, the `t3code` actor, and the refusal of other commands in a process started from T3 Code.

## Goal

T2 of the plan the owner approved, `spec/features/AR0894-plan-a-t3code-plugin-so-a-t3-code-thread-sees-the-state-hands-over-work-and/plan.md` at 4ea644f9 (AR-D987): its row T2, its Approach, Files and Risks that concern it are this ticket's, and the plan's recommended options hold.

- Kind: feat

## Done means

- `arthur mcp` answers over stdio with exactly the five tools `board`, `ticket`, `jobs`, `job_log`, `decisions`, as the plan's table and "Common to all" describe them; a test asserts the exact list, and another that every stdout line of the real command is JSON-RPC.
- Each tool is tested without a project, with an unknown one and with a broken board file; an answer is at most 8,000 characters and then says how much was cut.
- A secret value, an owner's quoted words in a Decisions line and a `continue` line, planted in the data, are absent from every answer.
- The server's `instructions` are the plan's text.
- `actor` answers `t3code` in `arthur mcp` and in any `arthur` command run from a T3 thread, never in `arthur run`.
- In a process started from T3 Code, `spawn`, `merge` and `decision answer` are refused; only the commands a job may run, and `mcp`, go through. With the plugin off the refusal is not asked.
- Off test, with the real CLI, once with `enabled: false` and once with the plugin absent: `arthur mcp` prints one stderr line, nothing on stdout, and exits 2; `help` lacks it; no actor is `t3code`; no role's prompt holds T3 text.
- `npm run check`, `npm test` and `npm run mutate` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/t3code/` (new, made with `arthur plugin new t3code --budget 800`, as the plan says): `src/t3code.ts`, `src/mcp-server.ts`, `src/read-tools.ts`, `src/t3-thread.ts`, tests, docs.
- `test/structure.test.ts`: the plugin's first line budget, 800 (AR-D987).
- `arthur.config.example.ts` and `docs/setup.md`.

Out:
- T3 Code's settings (T3), the board view (T4), any tool that writes (T5, T6).
- The owner's own `arthur.config.ts`: the coordinator adds the plugin once T3 is merged.

## Decisions

- 2026-12-30: Source: T2 of the AR0894 plan (plan.md at 4ea644f9), approved by the owner (AR-D987).
- 2026-12-30: Ticket approved by the owner: AR0896, a T3 Code thread can read the board, tickets, jobs and open decisions through arthur mcp, budget $16.60; the owner: "AR-D988 1, AR-D989 1, AR-D990 1, AR-D991 1, AR-D992 1, AR-D993 1" (AR-D989)
- 2026-12-31: Line budget: the new package `t3code` starts at 800 (`test/structure.test.ts`), as the plan of AR0894 names it, approved by the owner (AR-D987).
- 2026-12-31: Merge AR0896 (t3code plugin: arthur mcp reads the board, tickets, jobs and decisions) into main; the owner: "AR-D1028 1" (AR-D1028)
