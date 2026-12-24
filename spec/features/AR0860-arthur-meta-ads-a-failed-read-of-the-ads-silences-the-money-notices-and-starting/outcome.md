# AR0860 - Outcome

- Merged: 2026-12-24, `37aed442`
- Branch: arthur/2026-12-24-worker-7e4bdf1b
- Reviews: review-1.md PASS
- Cost: worker $3.20, reviews $1.74; review rounds 1

## What went in

- packages/marketing-meta/src/ads-watch.ts: reads spend and ads separately, and records the 80% and 100% notices per cap
- packages/marketing-meta/src/ads-commands.ts: a start of a campaign started before writes no ad and names the paused ones
- packages/marketing-meta/src/meta-writes.ts: the decision ask line can carry a note in its question
- packages/marketing-meta/src/ads-changes.ts: `ads budget` also holds to Meta's `spend_cap`
- packages/marketing-meta/src/ads-report.ts: reads the campaign's `spend_cap` for budget proposals
- packages/marketing-meta/src/ads-proposals.ts: proposes no budget move over what `ads budget` allows
- packages/marketing-meta/src/ads-add.ts: takes up the paused ad an unanswered create left on Meta
- packages/marketing-meta/docs/commands/meta.md: describes the new start, budget, add, watch and report behavior
- packages/marketing-meta/test/fake-graph.ts: an ad create that Meta refuses with an error no longer leaves an ad
- packages/marketing-meta/test/meta-ads-changes.test.ts: tests for restart, `spend_cap` and take-up
- packages/marketing-meta/test/meta-ads-report.test.ts: tests the budget move against `spend_cap`
- packages/marketing-meta/test/meta-ads-watch.test.ts: tests for separate reads, cap changes and old `watch.json`
- spec/features/AR0860-arthur-meta-ads-a-failed-read-of-the-ads-silences-the-money-notices-and-starting/findings.md: findings F1 and F2
- spec/roadmap.md: entries 126 and 128 state the new behavior
- test/structure.test.ts: `marketing-meta` line budget is 3182

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2366/2439 passed.

## Left open

- Deferred (client summary): F1. A campaign Meta stops at its own spend_cap may get no money notice after capPerCampaign is raised
- Deferred (client summary): F2. ads start of a campaign started before turns on an ad set the owner paused in Ads Manager
- Deferred (client summary): F3. a restart between the two reads repeats a money notice
- Deferred (client summary): F4. the take-up depends on Meta returning the creative exactly as sent
