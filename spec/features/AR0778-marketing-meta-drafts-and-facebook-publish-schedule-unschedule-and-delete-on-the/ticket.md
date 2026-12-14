# AR0778 - marketing-meta: drafts, and Facebook publish, schedule, unschedule and delete on the owner word (roadmap 123)

```json
{
  "id": "AR0778",
  "title": "marketing-meta: drafts, and Facebook publish, schedule, unschedule and delete on the owner word (roadmap 123)",
  "date": "2026-12-14"
}
```

## Description

The second piece of the `marketing-meta` plugin: an agent drafts a post (text and picture) for a project's Facebook and Instagram, the owner sees it, and only on his recorded word is it published, scheduled, unscheduled or deleted on Facebook. Instagram's writes come with roadmap 124, ads with 125 to 129.

## Goal

- Kind: feat

Roadmap entry 123 (`spec/roadmap.md`, `## Marketing (Meta)`), from the approved plan of AR0770 (`spec/features/AR0770-plan-a-marketing-meta-plugin-that-drafts-schedules-and-reads-a-project-facebook/plan.md`, AR-D778). It builds on AR0774 (entry 122: the package, its token and the reads), merged on AR-D786. The owner, 2026-12-13: "Start the meta plugin", and every marketing-meta task on the Fable model with no limit.

## Done means

- Everything entry 123 lists under Package, Delivers and Done means, with each of its edge cases, as `spec/roadmap.md` words them; the plan's Approach is the detail.
- The decision kind `outside` in orchestration: a write to Meta goes out only on the owner's recorded answer of that kind for that draft and project, never by policy or by a recommendation, used once; each refusal tested in `packages/orchestration/test/decision-use.test.ts`.
- Tested against the fake host and AR0774's fake Graph API, its shapes file gaining each route this entry calls (source page and date read), its drift test passing.
- F3 of AR0774 (`packages/marketing-meta/src/graph-api.ts:33`): `fail()` masks the instance token but not the Page `access_token` that `readPage` returns, so a Meta error text echoing it would reach the thrown line; it masks every token the client holds, with a test that fails before the change.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip, each run as its own command; the survivors are named.
- The owner's steps for this entry (any new permission on the Page token, a test post he runs himself) are on `packages/marketing-meta/docs/marketing-meta.md`; the worker never writes to the real Meta.

## Scope

In:
- `packages/marketing-meta/`: drafts, the Facebook writes, their tests, docs and shapes.
- `docs/commands/meta.md`.
- `packages/orchestration/src/decision-log.ts`, `decision-writes.ts`, `decision-commands.ts`, `decision-use.ts`, their tests, and `packages/orchestration/docs/commands/decision.md`: the decision kind `outside`.
- `docs/plugin-api.md`: the `decision.owner` row.

Out:
- Instagram publish, schedule, unschedule and delete: entry 124.
- Ads and stats: entries 125 to 129.
- Comments and messages: AR0771.
- The owner's real token and his `arthur.config.ts`: the worker never reads or sets them.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0778, roadmap 123 of marketing-meta, on the Fable model; the owner: "AR-D787: approve" (AR-D787)
- 2026-12-14: Run AR0778 on the Fable model with no budget limit (--budget 0); the owner: "AR-D788: no limit" (AR-D788)
