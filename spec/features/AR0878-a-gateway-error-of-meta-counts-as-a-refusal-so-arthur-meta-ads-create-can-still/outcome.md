# AR0878 - Outcome

- Merged: 2026-12-27, `61a9e171`
- Branch: arthur/2026-12-26-worker-0ed464c6
- Reviews: review-1.md PASS
- Cost: worker $0.92, reviews $0.70; review rounds 1

## What went in

- packages/marketing-meta/src/graph-api.ts: a 5xx answer without Meta's `error` object (no `fbtrace_id`) is thrown with the cause `unanswered`, so it counts as an answer Meta never gave.
- packages/marketing-meta/test/meta-ads-campaign.test.ts: tests that a gateway's 500, 502, 503 or 504 makes the next `ads create` send nothing, and that Meta's own 5xx errors and 4xx answers are still refusals.
- packages/marketing-meta/docs/commands/meta.md: lists a 5xx without Meta's `error` object among the lost answers, for ads and posts, and among the refusal lines.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2456/2529 passed.

## Left open

- Findings: none; no findings.md on this ticket.
