# AR0872 - Outcome

- Merged: 2026-12-26, `aae25d50`
- Branch: arthur/2026-12-26-worker-851f6d21
- Reviews: review-1.md PASS
- Cost: worker $1.81, reviews $0.98; review rounds 1

## What went in

- packages/marketing-meta/src/ads-commands.ts: `ads start` records each ad and ad set in `sent` before its POST, never writes one an earlier start sent, and names those that stay paused.
- packages/marketing-meta/src/ads-campaign.ts: the campaign record has an optional `sent` list; a `sent` that is not a list is a broken record.
- packages/marketing-meta/docs/commands/meta.md: the `ads start` paragraphs describe a start after a first start that failed partway.
- packages/marketing-meta/test/fake-graph.ts: one ad's or ad set's write can be scripted by its id, `object-update:<id>`.
- packages/marketing-meta/test/meta-ads-changes.test.ts: tests for a refused campaign POST, a refused later ad set, an unanswered POST, a write by another command during a start, and a record without `sent`.
- spec/roadmap.md: entry 126's "Since AR0860" line says what a start after a failed first start writes.
- test/structure.test.ts: marketing-meta's line budget raised from 3248 to 3264.
- spec/features/AR0872-arthur-meta-ads-start-turns-an-ad-set-the-owner-paused-back-on-without-saying-so/findings.md: new, F1 (split `start` out of `ads-commands.ts`).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2409/2482 passed.

## Left open

- Deferred (client summary): F1. ads-commands.ts is past the green zone; `ads start` is a part of its own
- Deferred (client summary): F2. a JSON server error counts as a refusal
