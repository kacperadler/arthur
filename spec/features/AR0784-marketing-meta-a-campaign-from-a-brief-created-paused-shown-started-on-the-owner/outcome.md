# AR0784 - Outcome

- Merged: 2026-12-16, `eeb55885`
- Branch: arthur/2026-12-15-worker-9a77ea2e
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $84.74, reviews $1.30; review rounds 2

## What went in

- `packages/marketing-meta/src/ads-brief.ts`: reads and checks the campaign brief, every path held inside the project's checkout (symlink, hard link, `..`, absolute refused); computes the brief's hash and the campaign's most-it-can-spend.
- `packages/marketing-meta/src/ads-campaign.ts`: the campaign record (atomic write, resumable), the money checks against the account, and `ads create`: every object POSTed `PAUSED` with `spend_cap`, UTM tags set by the plugin.
- `packages/marketing-meta/src/ads-commands.ts`: `ads show` (read back from Meta, prints the key and hash), `ads discard` (never-started only) and `ads start` (decision gate, hash recompute, AR-D803 spending-limit rule, ads/ad sets `ACTIVE` before the campaign).
- `packages/marketing-meta/src/meta-command.ts`: usage and SPEC rows for the four campaign verbs, dispatch to `campaignCommand` with the project's checkout.
- `packages/marketing-meta/src/meta-ads.ts`: exports `amount`, `adsOf`, `readAccount`; the account read gains `min_campaign_group_spend_cap` and `min_daily_budget`; comments point at ads-campaign.ts.
- `packages/marketing-meta/src/meta-page.ts`: `Project` carries the checkout `path`.
- `packages/marketing-meta/src/marketing-meta.ts`: passes each project's `path` through from `projects`; header covers entry 126.
- `packages/marketing-meta/test/fake-graph.ts`: the fake Marketing API's campaign routes, created objects kept so the reads answer them back; the account carries the minimums; the ads token checked on the new routes.
- `packages/marketing-meta/test/fake-shapes.test.ts`: builds a campaign through the fake and holds all 11 new routes to the recorded shapes.
- `packages/marketing-meta/test/marketing-meta-shapes.json`: the new routes' shapes, their Meta reference pages and the 2026-12-15 read date; ad-account gains the minimums.
- `packages/marketing-meta/test/meta-ads-campaign.test.ts`: the entry's tests — every brief refusal, the path-escape forms, the money boundaries, resume without duplicates, show read-back, every hashed field's change refused, decision and spending-limit refusals with the prepaid start, discard, usage.
- `packages/marketing-meta/test/meta-command.test.ts`: the usage test pins the four new verbs.
- `packages/marketing-meta/docs/commands/meta.md`: the campaign section — brief keys and example, the four commands, the money checks, the key and the refusal lines.
- `packages/marketing-meta/docs/marketing-meta.md`: the summary covers entry 126; the owner's smoke run for entry 126.
- `test/structure.test.ts`: marketing-meta's line budget to 1665 (merged over main's 1231).
- `spec/features/AR0784-marketing-meta-a-campaign-from-a-brief-created-paused-shown-started-on-the-owner/findings.md`: F1, the stale vision line, open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2027/2099 passed.

## Left open

- Deferred (client summary): F1. The vision's marketing-meta row still calls the campaigns "later (126 to 129)"
