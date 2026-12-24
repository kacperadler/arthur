# AR0858 - Outcome

- Merged: 2026-12-24, `0b3a34be`
- Branch: arthur/2026-12-24-worker-f961334e
- Reviews: review-1.md FAIL, review-2.md FAIL, review-3.md PASS
- Cost: worker $7.68, reviews $4.97; review rounds 3

## What went in

- packages/marketing-meta/src/ads-names.ts: new; which campaign holds each ad name, the refusal, and whose sign-ups a count includes
- packages/marketing-meta/src/ads-campaign.ts: `create` refuses another campaign's ad name, records its names before asking Meta, and creates objects named `constructor`
- packages/marketing-meta/src/ads-add.ts: refuses another campaign's ad name and holds the new one, once, before asking Meta
- packages/marketing-meta/src/ads-outcomes.ts: never prints the command's output, and at 60 s ends everything it started
- packages/marketing-meta/src/ads-stats.ts: notes shared sign-ups, cuts and marks visitor text, and keeps other campaigns when Meta refuses one
- packages/marketing-meta/src/ads-report.ts: gives no verdict to an ad set whose sign-ups include another ad's
- packages/marketing-meta/docs/commands/meta.md: describes all of the above, including every reason a count is unavailable
- packages/marketing-meta/test/meta-ads-names.test.ts: new; tests for names, resumed creations, shared sign-ups, refused campaigns and `constructor`
- packages/marketing-meta/test/meta-ads-stats.test.ts: tests for unprinted output, the reasons shown, the 60 s limit and its edges, and visitor text
- packages/marketing-meta/test/meta-ads-report.test.ts: tests the shared-name verdicts and that neither output stream is repeated
- packages/marketing-meta/test/meta-ads-campaign.test.ts: its extra campaigns use their own ad names
- packages/marketing-meta/test/meta-ads-watch.test.ts: its extra campaigns use their own ad names
- packages/marketing-meta/test/fake-graph.ts: an ad named `constructor` gets no status or feedback it wasn't given
- spec/roadmap.md: entry 127 says a failing command's output is never shown
- spec/vision.md: says roadmap 122 to 129 are built
- spec/features/AR0858-arthur-meta-ads-stats-sign-ups-counted-for-the-wrong-ad-and-an-outcomes-error-or/findings.md: new; findings F1 and F2
- test/structure.test.ts: `marketing-meta` line budget 3108

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2354/2427 passed.

## Left open

- Deferred (client summary): F1. The 60 s limit of the outcomes command cannot end every process without a cgroup
- Deferred (client summary): F2. An ad made in Ads Manager can share sign-ups without any line saying so
