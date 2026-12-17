# AR0800 - Outcome

- Merged: 2026-12-17, `d07b0496`
- Branch: arthur/2026-12-16-worker-5962575d
- Reviews: review-1.md FAIL, review-2.md PASS, review-3.md PASS
- Cost: worker $7.04, reviews $1.05; review rounds 3

## What went in

- packages/marketing-meta/src/ads-commands.ts: reads every page of a campaign's ad sets and ads using the `after` cursor on the configured server. It refuses a page past the record's count plus one, so the read always ends. `start` refuses before the decision when the ad sets or ads on Meta are not the record's. The key covers the campaign's objective, special_ad_categories and status, each ad set's status and DSA fields, and each ad's status and ad set.
- packages/marketing-meta/src/graph-api.ts: the header comment says `paging.next` is never printed or followed, and that a paged read asks by its `after` cursor.
- packages/marketing-meta/src/meta-command.ts: the header comment says only a campaign's read-back pages, by cursor, and that `paging.next` is never followed.
- packages/marketing-meta/docs/commands/meta.md: `ads show` reads every page; the key's full field list; `ads start`'s id refusal; the page-bound refusal in the errors list.
- packages/marketing-meta/test/fake-graph.ts: the campaign's ad set and ad routes return 25 items per page (or `limit`) with real cursors, and `next` only while items remain. A route can be scripted per request with `pages`.
- packages/marketing-meta/test/fake-shapes.test.ts: a second ad set and ad, read at `limit=1`, so the recorded `paging.next` shape is checked on a page that is not the last.
- packages/marketing-meta/test/meta-ads-campaign.test.ts: tests that:
- spec/roadmap.md: entry 126 describes the paged read-back, the id refusal and the key's full field list (AR0800).
- test/structure.test.ts: marketing-meta line budget 1951 (main's 1935 plus AR0800's 16).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2049/2121 passed.

## Left open

- Findings: none; no findings.md on this ticket.
