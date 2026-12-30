# AR0885 - Outcome

- Merged: 2026-12-30, `b5bd6fb7`
- Branch: arthur/2026-12-30-worker-98168465
- Reviews: review-1.md PASS
- Cost: worker $3.70, reviews $1.27; review rounds 1

## What went in

- packages/marketing-meta/src/ads-lock.ts: new; `holding` runs one create, add or discard of a campaign at a time under `<campaign>.lock`, and `checkName` refuses a word that is no campaign name
- packages/marketing-meta/src/ads-commands.ts: `ads create` and `ads discard` run under the campaign's lock, and discard reads the record once it holds it
- packages/marketing-meta/src/ads-campaign.ts: `create` takes the brief already read, since its caller needs the name for the lock
- packages/marketing-meta/src/ads-add.ts: `addAd` holds the campaign's lock for its whole run
- packages/marketing-meta/test/meta-ads-campaign.test.ts: tests two creates at once, a discard during a create, live and dead locks, the lock's place outside the folder, and bad names
- packages/marketing-meta/test/meta-ads-changes.test.ts: tests two adds at once with a discard meanwhile
- packages/marketing-meta/docs/commands/meta.md: the `ads create` paragraph describes the lock, the refusal line and the takeover
- spec/roadmap.md: entry 126 has a "Since AR0885" line
- spec/features/AR0885-two-arthur-meta-ads-create-of-one-brief-at-once-make-two-campaigns-on-meta-and/findings.md: new; F1 open, F2 dropped
- test/structure.test.ts: marketing-meta's line budget is 3850

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2554/2627 passed.

## Left open

- Deferred (client summary): F1. A discard during ads start deletes the campaign and leaves a record of it
