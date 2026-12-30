# AR0897 - t3code plugin: Arthur adds its own entry to T3 Code's settings, takes it out with arthur mcp remove, and arthur doctor shows it

```json
{
  "id": "AR0897",
  "title": "t3code plugin: Arthur adds its own entry to T3 Code's settings, takes it out with arthur mcp remove, and arthur doctor shows it",
  "date": "2026-12-30"
}
```

## Description

T3 of the t3code plugin's plan (AR0894): at each start of `arthur run` the plugin writes its own `mcpServers` entry into `~/.t3/userdata/settings.json`, so the owner adds nothing by hand.

## Goal

T3 of the plan the owner approved, `spec/features/AR0894-plan-a-t3code-plugin-so-a-t3-code-thread-sees-the-state-hands-over-work-and/plan.md` at 4ea644f9 (AR-D987): its row T3, its Approach, Files and Risks that concern it are this ticket's, and the plan's recommended options hold.

- Kind: feat

## Done means

- The entry is the plan's, written only when it is missing or out of date; every other key and entry keeps its value and order, and the file its mode; it is written under a temporary name and renamed, and read back.
- One test per row of the plan's table of cases, in a temporary folder: file missing, not valid JSON, entry edited by hand, an `arthur` entry that is not the plugin's, T3 Code not installed; each compares every other key before and after.
- `arthur mcp remove` takes out the plugin's own entry only.
- `arthur doctor` has the plugin's two lines and names a file it could not write or read.
- No test reads or writes the real `~/.t3`.
- After the merge, before the ticket counts as proven, the coordinator and the owner check a real Claude thread and a real OMP thread in T3 Code: each lists the tools and repeats a rule from `instructions`, and `T3CODE_THREAD_ID` is set in each. The worker writes the exact steps in the plugin's docs.
- `npm run check`, `npm test` and `npm run mutate` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/t3code/src/t3-settings.ts` (new), `src/t3code.ts`, tests and docs.

Out:
- Any other key of T3 Code's settings, and any other file of T3 Code.

## Decisions

- 2026-12-30: Source: T3 of the AR0894 plan (plan.md at 4ea644f9), approved by the owner (AR-D987).
- 2026-12-30: Ticket approved by the owner: AR0897, Arthur adds its own entry to T3 Code settings and arthur doctor shows it, budget $16.60; the owner: "AR-D988 1, AR-D989 1, AR-D990 1, AR-D991 1, AR-D992 1, AR-D993 1" (AR-D990)
