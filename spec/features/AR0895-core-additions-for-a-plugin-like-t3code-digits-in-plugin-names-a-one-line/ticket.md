# AR0895 - Core additions for a plugin like t3code: digits in plugin names, a one-line unknown command, a job's last lines, a refused command

```json
{
  "id": "AR0895",
  "title": "Core additions for a plugin like t3code: digits in plugin names, a one-line unknown command, a job's last lines, a refused command",
  "date": "2026-12-30"
}
```

## Description

T1 of the t3code plugin's plan (AR0894): four small additions to the core, none naming T3 Code, that the plugin builds on.

## Goal

T1 of the plan the owner approved, `spec/features/AR0894-plan-a-t3code-plugin-so-a-t3-code-thread-sees-the-state-hands-over-work-and/plan.md` at 4ea644f9 (AR-D987): its row T1, its Approach, Files and Risks that concern it are this ticket's, and the plan's recommended options hold.

- Kind: feat

## Done means

- A plugin name may hold digits (`t3code` loads); a name of another bad form is still refused.
- An unknown command prints one line on stderr, `arthur: unknown command <name>; arthur help lists the commands`, nothing on stdout, and exits 2; the tests that pin the old two lines are updated.
- `host.jobs.log(id, lines)` answers a job's last lines; tested for an unknown job, a job without a log, and more lines asked than there are.
- A plugin may provide `command.refuse`, asked by the CLI with `{ command, inJob }` before a command runs: a text refuses it with that text, no text lets it run, and with no provider nothing changes.
- Each of the four has a test that fails without it.
- `docs/plugin-api.md` and `packages/core/docs/commands/help.md` say all of it. No file of the core or another plugin names T3 Code beyond the Git config keys of AR0893.
- `spec/roadmap.md` has one entry per ticket of the plan, T1 to T6, and `spec/vision.md` the plan's proposed line, both in the plan's words.
- `npm run check`, `npm test` and `npm run mutate` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/core/src/plugin-host.ts`, `core-commands.ts`, `cli.ts`, `host.ts`, `host-jobs.ts`, `job-records.ts`, `testing.ts`, their tests, and other packages' tests that pin the old unknown-command text.
- `test/structure.test.ts`: the core's line budget from 7800 to 7850.
- `docs/plugin-api.md`, `packages/core/docs/commands/help.md`, `spec/roadmap.md`, `spec/vision.md`.

Out:
- The plugin itself (T2 on).

## Decisions

- 2026-12-30: Source: T1 of the AR0894 plan (plan.md at 4ea644f9), approved by the owner (AR-D987).
- 2026-12-30: Ticket approved by the owner: AR0895, four small general additions to Arthur core that the T3 Code plugin needs, budget $16.60; the owner: "AR-D988 1, AR-D989 1, AR-D990 1, AR-D991 1, AR-D992 1, AR-D993 1" (AR-D988)
- 2026-12-30: Line budget: the core goes from 7800 to 7850 (`test/structure.test.ts`), as the approved plan of AR0894 names it (AR-D987).
- 2026-12-30: AR0895 writes its final message and gets its review now, before the restart, with --ignore-restart; the owner: "AR-D1000 1, AR-D1001 1, AR-D995 1, AR-D996 2, AR-D997 1" (AR-D1000)
