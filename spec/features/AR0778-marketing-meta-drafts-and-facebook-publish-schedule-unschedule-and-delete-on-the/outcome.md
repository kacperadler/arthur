# AR0778 - Outcome

- Merged: 2026-12-14, `8bb68a7e`
- Branch: arthur/2026-12-14-worker-46c93687
- Reviews: review-1.md FAIL, review-2.md PASS, review-3.md PASS
- Cost: worker $102.37, reviews $1.70; review rounds 3

## What went in

- `packages/orchestration/src/decision-log.ts`: KINDS now includes `outside`.
- `packages/orchestration/src/decision-writes.ts`: an `outside` ask needs exactly one `--what '<key>'` and an approval option; `impact()` makes it high-impact; the no-class comment names outside.
- `packages/orchestration/src/decision-commands.ts`: `--what` accepted as a key with `--kind outside`; usage line updated.
- `packages/orchestration/src/decision-use.ts`: `refusal()` covers `outside` (approval pick, key among `--what`, quoted key in the no-id hint, used once).
- `packages/orchestration/src/decision-class.ts`: `class propose` refuses `--kind outside` as it refuses plan and merge (AR0779).
- `packages/orchestration/src/decision-classes.ts`: `byPolicy` answers no `outside` question, as none of plan or merge.
- `packages/orchestration/test/decision-use.test.ts`: the `outside` refusals, and the no-class/no-policy/no-recommendation test in the post-AR0779 shape.
- `packages/orchestration/test/decisions.test.ts`: outside ask refusals, the high-impact row, kind-list strings, the propose-refusal loop covering plan, merge and outside.
- `packages/orchestration/docs/commands/decision.md`: the `outside` kind (owner-only, no class, key semantics), merged with AR0779's wording.
- `packages/orchestration/docs/commands/decisions.md`: "the seven" kinds.
- `packages/marketing-meta/src/drafts.ts`: draft storage, picture/caption checks, numbering, key hash.
- `packages/marketing-meta/src/draft-command.ts`: `drafts`, `draft new|edit|show|drop`.
- `packages/marketing-meta/src/meta-writes.ts`: `publish|schedule|unschedule|delete` behind `decision.owner`, state recording, `--at` parsing.
- `packages/marketing-meta/src/meta-command.ts`: verb table, parsing and dispatch for reads, drafts and writes; multi-line usage.
- `packages/marketing-meta/src/graph-api.ts`: `send()` (POST multipart/DELETE), the `unanswered` cause, every held token masked (F3 of AR0774).
- `packages/marketing-meta/src/meta-page.ts`: `readPage` pushes the Page token into `instance.hide` and returns the name alone.
- `packages/marketing-meta/src/marketing-meta.ts`: passes the host to the command; instances carry `hide`.
- `packages/marketing-meta/test/fake-graph.ts`: photos/feed/delete routes, multipart body parsing, POST fields/files in `seen`, the `"hang"` script.
- `packages/marketing-meta/test/marketing-meta-shapes.json`: page-photos, page-feed, page-post-delete shapes with sources and dates (read 2026-12-14).
- `packages/marketing-meta/test/fake-shapes.test.ts`: the three write routes in the drift test.
- `packages/marketing-meta/test/draft-command.test.ts`: draft behaviors and every draft refusal.
- `packages/marketing-meta/test/meta-writes.test.ts`: the writes, the ask line, the gate, failed/unknown recording, the schedule window, delete.
- `packages/marketing-meta/test/meta-timeout.test.ts`: a write with no answer in 30 s is recorded `unknown`, never `failed`.
- `packages/marketing-meta/test/meta-command.test.ts`: new usage rows, act-on wording, the F3 masking test, the usage-content pin.
- `packages/marketing-meta/test/meta-token.test.ts`: test instances carry `hide`.
- `packages/marketing-meta/docs/commands/meta.md`: drafts, writes, keys and refusals documented.
- `packages/marketing-meta/docs/marketing-meta.md`: entry-123 scope and the owner's test-post steps.
- `docs/plugin-api.md`: `decision.owner` row names marketing-meta and the outside semantics.
- `docs/architecture/core-and-plugins.mmd`: marketing-meta node mentions drafts and the Facebook writes.
- `README.md`: marketing-meta bullet covers drafts and the Facebook writes on the owner's word.
- `arthur.config.example.ts`: marketing-meta comment covers roadmap 123.
- `test/structure.test.ts`: orchestration's line budget 3324 → 3336.
- `spec/features/AR0778-marketing-meta-drafts-and-facebook-publish-schedule-unschedule-and-delete-on-the/findings.md`: F1 (vision row stale) and F2 (900/900 budget) recorded.
- `spec/features/AR0778-marketing-meta-drafts-and-facebook-publish-schedule-unschedule-and-delete-on-the/ticket.md`: the F3 Done-means line added before my work (commit 71186a5e, by the coordinator flow).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1979/2051 passed.

## Left open

- Deferred (client summary): F1. The vision's marketing-meta row still says drafts and the Facebook writes are to come
- Deferred (client summary): F2. marketing-meta sits at exactly its 900-line budget; entry 124 cannot fit without a raise
- Deferred (client summary): F3. the owner's grant still auto-answers an `outside` ask by recommendation (its exclusion list covers class, plan, budget and merge, not outside)
