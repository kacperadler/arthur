# AR0832 - The project role still says the marketing agent works with drafts and tickets until a marketing plugin lands

```json
{
  "id": "AR0832",
  "title": "The project role still says the marketing agent works with drafts and tickets until a marketing plugin lands",
  "date": "2026-12-20"
}
```

## Description

A marketing role agent reads the project role, which tells it to work only with drafts and tickets "until a marketing plugin lands". The marketing-meta plugin has landed: it reads, drafts, publishes, schedules and runs ads, each write on the owner's recorded word, and a role agent may run it for its own project. The line is replaced by one that says so.

## Goal

Evidence:
- `packages/orchestration/roles/project.md:68`: "The marketing agent works with drafts and tickets until a marketing plugin lands."
- `packages/marketing-meta/docs/commands/meta.md:15`: "a project's own agent (`agent:<p>`, a role agent `agent:<p>/<name>` too) only for its own project", and each write only on the owner's recorded decision.
- Found by a project agent's worker while writing a marketing role agent's brief (2026-12-20): the agent reads both that line and its brief, which contradict each other.

- Kind: docs

## Done means

- `roles/project.md` no longer says a marketing plugin is to come. Its line says a role agent may use the marketing plugin a project's file names (`arthur meta`, its help for each verb) for its own project alone, every write to Facebook, Instagram or ads only on the owner's recorded word, as `meta.md` says; where a project names no Meta accounts it works with drafts and tickets.
- No other rule of the section changes. `npm run check` and `npm test` pass (a test that pins the role's text, if any, follows the new line).

## Scope

In:
- `packages/orchestration/roles/project.md`: line 68.

Out:
- What `arthur meta` permits: unchanged, `packages/marketing-meta`.

## Decisions

- 2026-12-29: Ticket approved by the owner: AR0832, the project role names the marketing plugin that exists, budget $5.21; the owner: "AR-D960 AR-D961 AR-D962 AR-D963 AR-D964 AR-D965 AR-D966 AR-D967 AR-D968 AR-D969 AR-D970 AR-D971 AR-D972 yes" (AR-D971)
- 2026-12-29: Merge AR0832 (the project role names the marketing plugin) into main; the owner: "AR-D983 1, AR-D984 yes, merge it" (AR-D984)
