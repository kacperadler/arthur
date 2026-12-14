# AR0774 - marketing-meta: the plugin, its Page token, arthur meta status and the reads (roadmap 122)

```json
{
  "id": "AR0774",
  "title": "marketing-meta: the plugin, its Page token, arthur meta status and the reads (roadmap 122)",
  "date": "2026-12-13"
}
```

## Description

The first piece of the `marketing-meta` plugin the owner asked for: the package itself, its Page token, `arthur meta status`, and reading a project's published and scheduled Facebook and Instagram posts. Nothing in it writes to Meta; publishing comes with roadmap 123 and 124, ads with 125 to 129.

## Goal

- Kind: feat

Roadmap entry 122 (`spec/roadmap.md`, `## Marketing (Meta)`), from the approved plan of AR0770 (`spec/features/AR0770-plan-a-marketing-meta-plugin-that-drafts-schedules-and-reads-a-project-facebook/plan.md`, AR-D778). The owner, 2026-12-13: "Start the meta plugin". Entries 123 to 129 build on it.

## Done means

- Everything entry 122 lists under Package, Delivers and Done means, with each of its edge cases, as `spec/roadmap.md` words them; the plan's Approach is the detail.
- The package is created with `arthur plugin new marketing-meta --budget 900`; its first line budget is 900, set by the approved plan.
- Tested against the fake host and a fake Graph API in the shape of Meta's v27.0 documentation, every field included, with a shapes file naming each route's source page and the date read, and its drift test, as `packages/dokploy/test/fake-shapes.test.ts`.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip; the survivors are named.
- The owner's one-time setup steps for this entry are on `packages/marketing-meta/docs/marketing-meta.md`; the owner's smoke run with his real token is a step there, not run by the worker.

## Scope

In:
- `packages/marketing-meta/` (new): its source, tests, docs and `package.json`.
- `docs/commands/meta.md` (new).
- `packages/orchestration/roles/coordinator.md` and `packages/orchestration/roles/project.md`: one line each.
- The workspace files `arthur plugin new` changes.

Out:
- Drafts and any write to Meta: entries 123 and 124.
- Ads and stats: entries 125 to 129.
- The owner's real token and his `arthur.config.ts`: the worker never reads or sets them.

## Decisions
- 2026-12-13: Ticket approved by the owner: AR0774, roadmap 122 of marketing-meta, on the Fable model, budget $13.62, started once the owner allows jobs; the owner: "AR-D781 yes" (AR-D781)
- 2026-12-13: Continue AR0774 on the Fable model with no budget limit (--budget 0); the owner: "AR-D784 - continue with no limit" (AR-D784)
- 2026-12-14: Merge AR0774; the owner: "AR-D786 yes" (AR-D786)
