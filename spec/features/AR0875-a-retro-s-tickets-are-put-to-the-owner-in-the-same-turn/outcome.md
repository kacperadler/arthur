# AR0875 - Outcome

- Merged: 2026-12-27, `dc2bf22c`
- Branch: arthur/2026-12-27-worker-785058e7
- Reviews: review-1.md PASS
- Cost: worker $1.04, reviews $0.70; review rounds 1

## What went in

- packages/manage/roles/coordinator/retro-ended.md: step 2 asks the owner about each new ticket, and unasked earlier retro tickets, in the same turn; the reply carries the questions by day and is one line at night.
- packages/manage/docs/manage.md: the paragraph on what follows a retro says the questions are asked, that `spec/decisions.jsonl` is committed, and how the reply differs by day and night.
- packages/manage/evals/retro/scenario.json: stubs the budget figure and three decision ids, and expects the three asks and their ids in the reply.
- packages/manage/evals/retro/fixture/spec/build.json: the board holds SH0009, an earlier retro's ticket at `planning`.
- packages/manage/evals/retro/fixture/spec/features/SH0009-ask-the-reviewer-to-try-an-empty-cart/ticket.md: new fixture ticket sourced from an earlier retro.
- packages/develop/test/scenarios.test.ts: the `manage/retro` right turn asks all three; the wrong turn fails on the missing SH0009 question and the missing ids.
- spec/features/AR0875-a-retro-s-tickets-are-put-to-the-owner-in-the-same-turn/findings.md: new, holds F1.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2458/2531 passed.

## Left open

- Deferred (client summary): F1. A retro with no proposals asks about no earlier retro's ticket
- Deferred (client summary): F2. The night reply relies on a morning report that may be off
