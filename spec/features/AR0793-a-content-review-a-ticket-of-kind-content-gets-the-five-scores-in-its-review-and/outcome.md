# AR0793 - Outcome

- Merged: 2026-12-17, `a0338c3d`
- Branch: arthur/2026-12-14-worker-1fdc9e0b
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $47.66, reviews $1.03; review rounds 2

## What went in

- `packages/core/src/ticket-template.ts`: `KINDS` includes `content`.
- `packages/core/templates/ticket.md`: the Kind comment lists `content`.
- `packages/core/docs/commands/ticket.md`: both kinds lists (the template sentence and the refusal message) include `content`; "three of Arthur's own".
- `packages/core/test/board.test.ts`: the kinds list with `content`; `planned` accepted for every kind, refused on an unknown one.
- `packages/delivery/src/content-review.ts`: new; reads a ticket's Kind in the main checkout and builds the content section (rubric plus `<criteriaDir>/content.md`, never through a symlink).
- `packages/delivery/roles/content-review.md`: new; the rubric: five scores 1-10, quotes with rewrites, FAIL under 8, PASS only at 8+ on every score of every piece.
- `packages/delivery/src/delivery.ts`: provides the content section as a `prompt` section for roles reviewer and worker.
- `packages/delivery/src/review-needed.ts`: `decide()` answers `review: <id> is a content ticket` before its `no review` rules.
- `packages/delivery/docs/commands/review.md`: new section "A content ticket".
- `packages/delivery/docs/commands/review-needed.md`: the content rule as rule 6, the later rules renumbered.
- `packages/delivery/test/content-review.test.ts`: new; section presence per role/kind, criteria-file rows (present, missing, empty, symlink, symlinked folder, folder, another project's criteriaDir), Kind read in the main checkout, missing/unreadable ticket.
- `packages/delivery/test/review-needed.test.ts`: content ticket rows: always reviewed, earlier rules first, missing/unreadable not content.
- `packages/orchestration/roles/coordinator.md`: one line: a posts/ads/marketing ticket takes Kind `content`.
- `packages/orchestration/roles/project.md`: the same line for a project agent.
- `packages/orchestration/docs/commands/board.md`: the `/board KIND` kinds list includes `content`.
- `packages/orchestration/test/board-commands.test.ts`: the kinds message includes `content`.
- `packages/orchestration/evals/later-is-a-ticket/scenario.json`: the stubbed `arthur ticket new` answers the new template line.
- `packages/manage/evals/audit-autopilot/scenario.json`: same stub update (its `find: KIND` edit step matches again).
- `packages/manage/evals/retro/scenario.json`: same stub update.
- `packages/manage/roles/auditor.md`: the finding-kind list includes `content`.
- `packages/findings/templates/findings.md`: the finding-kind list includes `content`.
- `packages/findings/docs/findings.md`: the on-merge `host.board.kinds` list includes `content`.
- `packages/findings/test/on-merge.test.ts`: the unknown-kind assertion uses the new template comment.
- `packages/develop/test/scenarios.test.ts`: the `KIND` find/replace constant matches the new template line.
- `docs/plugin-api.md`: delivery listed among the `prompt` providers.
- `test/structure.test.ts`: delivery's line budget 2511 → 2558.
- `test/ticket-kinds.test.ts`: kinds with `content`; writable templates pinned exactly, the coordinator-owned `_template/ticket.md` pinned as a prefix of the list.
- `spec/features/_template/findings.md`: the finding-kind list includes `content`.
- `spec/features/AR0793-a-content-review-a-ticket-of-kind-content-gets-the-five-scores-in-its-review-and/findings.md`: new; F1, the coordinator's one-line `_template/ticket.md` sync on main.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2056/2128 passed.

## Left open

- Deferred (client summary): F1. spec/features/_template/ticket.md still lists the kinds without content
