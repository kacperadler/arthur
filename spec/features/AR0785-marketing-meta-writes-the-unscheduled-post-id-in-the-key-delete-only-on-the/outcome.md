# AR0785 - Outcome

- Merged: 2026-12-15, `d3e5bb2d`
- Branch: arthur/2026-12-14-worker-299080dd
- Reviews: review-1.md PASS
- Cost: worker $23.26, reviews $0.51; review rounds 1

## What went in

- `packages/marketing-meta/src/meta-writes.ts`: unschedule's key names the Facebook post id it deletes; delete refuses any id not `<page id>_<post id>` of the project's own Page before the decision and any request; the gate hands `project` to `decision.owner`.
- `packages/marketing-meta/test/meta-writes.test.ts`: fake `decision.owner` can play the exact-key match; tests for the edited-id refusal, the Page-only delete with its 1/30/31-digit and empty-side limits, and `project` in every gate call.
- `packages/marketing-meta/docs/commands/meta.md`: documents the unschedule key's post id, the Page-only delete, and the project's-own-log rule.
- `packages/orchestration/src/decision-use.ts`: `Use` gains `project?`; a decision in another project's log than the write's is refused, naming both projects and `--project`.
- `packages/orchestration/src/silent.ts`: the owner's grant never answers an `outside` ask by recommendation; the grant's wording says so.
- `packages/orchestration/test/decision-use.test.ts`: setup takes added projects; test of a cross-project-log decision refused as the coordinator and the own-log yes passing.
- `packages/orchestration/test/silent.test.ts`: an outside ask with `--recommend` stays open under a grant; the grant's never-list wording updated.
- `packages/orchestration/docs/commands/decision.md`: the outside kind's post-id key, Page rule, project-log rule, and the grant leaving outside asks open.
- `packages/orchestration/docs/commands/silent.md`: the grant's never-list names outside questions.
- `docs/plugin-api.md`: `decision.owner` row documents `project?` and the project-log check.
- `spec/roadmap.md`: entry 123's key sentence notes the AR0785 tightenings.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1985/2057 passed.

## Left open

- Deferred (client summary): F1. unschedule never checks that `state.id` is on the project's Page
