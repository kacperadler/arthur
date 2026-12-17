# AR0783 - Outcome

- Merged: 2026-12-15, `1ee3608a`
- Branch: arthur/2026-12-15-worker-2047f6d2
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $60.64, reviews $1.31; review rounds 2

## What went in

- `packages/marketing-meta/src/meta-ads.ts`: the ads reads: account, status lines, targeting search, campaigns listing, ads doctor requirements, the currency table.
- `packages/marketing-meta/src/meta-stats.ts`: `arthur meta stats`: FB and IG post insights as one merged, newest-first list.
- `packages/marketing-meta/src/graph-api.ts`: two-token client (`adsView`), 8 Page permissions, ads permissions, errors 270/80004, per-token refusal wording.
- `packages/marketing-meta/src/marketing-meta.ts`: `adsTokenEnv` loading into the instance, ads piece check wired into `piece()`.
- `packages/marketing-meta/src/meta-command.ts`: the `ads status|ads targeting|stats` verbs, usage and dispatch, merged with AR0789's `--alt`.
- `packages/marketing-meta/src/meta-options.ts`: the `adsTokenEnv` option entry and messages.
- `packages/marketing-meta/src/meta-page.ts`: `AdsPiece` type and `checkAds`.
- `packages/marketing-meta/src/meta-doctor.ts`: appends the ads requirements.
- `packages/marketing-meta/test/fake-graph.ts`: fake Marketing API routes (ad account, search, insights, ads debug_token), ads-token auth guard.
- `packages/marketing-meta/test/marketing-meta-shapes.json`: seven new recorded shapes with sources and dates.
- `packages/marketing-meta/test/fake-shapes.test.ts`: exercises every new route against the record.
- `packages/marketing-meta/test/meta-ads.test.ts`: ads status/targeting, refusals, doctor, piece check, named-instance token, masking.
- `packages/marketing-meta/test/meta-stats.test.ts`: stats output, zeros, deprecated metric, insights permissions.
- `packages/marketing-meta/test/marketing-meta.test.ts`: option messages with `adsTokenEnv`, the options-file naming test.
- `packages/marketing-meta/test/meta-command.test.ts`: 8-permission pins, usage pins for the new verbs and `--alt`.
- `packages/marketing-meta/test/meta-token.test.ts`: 8-permission scope pins.
- `packages/marketing-meta/docs/commands/meta.md`: usage, the "Post stats and the ads reads" section, ads refusal lines, merged with the alt-text lines.
- `packages/marketing-meta/docs/marketing-meta.md`: `adsTokenEnv` option, the owner's ads setup with Meta's links, what stays his, 8 permissions, ads load refusals.
- `packages/core/test/env.test.ts`: the env check holds per-instance `adsTokenEnv` names, named and unnamed.
- `arthur.config.example.ts`: shows `adsTokenEnv` and the piece's `ads`.
- `spec/vision.md`: the marketing-meta row names the ads reads and stats.
- `test/structure.test.ts`: marketing-meta line budget → 1190 (merged count).
- `spec/features/AR0783-marketing-meta-ads-the-account-its-token-and-the-reads-and-post-stats-roadmap/findings.md`: F1 and F2, both open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2005/2077 passed.

## Left open

- Deferred (client summary): F1. The daily token check does not watch the ads token
- Deferred (client summary): F2. A very short token value shreds every output line into [token]
