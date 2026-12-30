# AR0892 - A project may cap its own jobs below maxAgents

```json
{
  "id": "AR0892",
  "title": "A project may cap its own jobs below maxAgents",
  "date": "2026-12-29"
}
```

## Description

`maxAgents` counts the jobs of every project together, so one project can take every slot. A project gets its own optional cap in its project file, so work on Arthur itself leaves room for the other projects.

## Goal

The owner decides how much of the server each project takes. Since 2026-12-23, 169 of 209 job runs were on Arthur's own repository (`arthur stats --since 2026-12-23`), and on 2026-12-29 all 5 running jobs were its own.

- Kind: feat

## Done means

- `orchestration.project({ maxAgents: 2 })` in a project file caps that project's jobs in a run; a spawn above it is refused with a message that names the cap and the running jobs, as the global one does.
- The global `maxAgents` still holds for all projects together, and a project without the option is capped by it alone.
- Edge cases, each with a test: a project cap above the global one; a value that is not a positive whole number refused at load; a job's end frees the slot at once; a review counts as a job of its project, and a refused hand-back is tried again when a slot of that project frees.
- The option's line in the option table and the page of `arthur spawn` say it.

## Scope

In:
- `packages/orchestration/src/spawn-rules.ts`, `packages/orchestration/src/orchestration-options.ts`: the option and its check.
- `packages/core/docs/commands/spawn.md`: the refusal.
- `packages/orchestration/docs/commands/coordinator.md`: the option's line in the option table.
- `packages/orchestration/test/`: the tests.

Out:
- The owner's own config, which Git ignores. Once this is merged, on his word: 2 for Arthur, and `audit.days` from two days a week to one.

## Decisions

- 2026-12-29: Source: a review of the server's load that the owner asked for.
- 2026-12-29: Ticket approved by the owner: AR0892, a project may cap its own jobs below maxAgents, budget $16.60; the owner: "AR-D975 AR-D976 AR-D977 yes" (AR-D977)
