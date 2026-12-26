# AR0870 - Outcome

- Merged: 2026-12-26, `613628bf`
- Branch: arthur/2026-12-26-worker-ad2ef99e
- Reviews: review-1.md PASS
- Cost: worker $3.62, reviews $1.43; review rounds 1

## What went in

- packages/marketing-meta/docs/commands/meta.md: says which lines, messages, doctor lines and drafts write tokens as `[token]`, split ones included
- packages/marketing-meta/src/ads-add.ts: masks Meta's status in the refusal of a leftover ad that is not paused
- packages/marketing-meta/src/ads-changes.ts: masks the ad set's name in the "has no end on Meta" refusal
- packages/marketing-meta/src/ads-report.ts: uses the shared `mask` on the report's lines
- packages/marketing-meta/src/ads-stats.ts: masks the account's time zone before use, so Node's error naming it holds no token
- packages/marketing-meta/src/ads-watch.ts: masks Meta's currency and an unrecorded ad's name in notices and messages; disapproval feedback uses `mask`
- packages/marketing-meta/src/graph-api.ts: exports `mask`, which also catches tokens split by control or formatting characters; failure lines use it
- packages/marketing-meta/src/instagram-post.ts: masks the container's status line and the published post's id and permalink
- packages/marketing-meta/src/instagram-slots.ts: comment says where a slot's line is masked
- packages/marketing-meta/src/meta-ads.ts: masks an unsupported currency in the refusal and the prepaid funds text
- packages/marketing-meta/src/meta-command.ts: printed lines use `mask`; a post's first line is masked before it is cut
- packages/marketing-meta/src/meta-page.ts: masks the Page name, Instagram username and wrong linked account
- packages/marketing-meta/src/meta-writes.ts: masks the Facebook post id before it is kept or printed
- packages/marketing-meta/test/fake-graph.ts: adds `split`, a token with control characters inside it
- packages/marketing-meta/test/instagram-writes.test.ts: tests masked container status, the scheduled slot's draft and notices, and post id and link
- packages/marketing-meta/test/meta-ads-changes.test.ts: tests the masked ad set name and `ads add` status
- packages/marketing-meta/test/meta-ads-report.test.ts: the `/ads` reply and daily message test uses a zero-width split token
- packages/marketing-meta/test/meta-ads-stats.test.ts: tests the masked time zone error
- packages/marketing-meta/test/meta-ads-watch.test.ts: tests masked currency, ad name and feedback, and that the record's ad name wins over a renamed one
- packages/marketing-meta/test/meta-ads.test.ts: tests the masked currency refusal and prepaid funds doctor line
- packages/marketing-meta/test/meta-command.test.ts: tests split tokens in failure lines and posts, and `mask` on tokens with regex characters
- packages/marketing-meta/test/meta-token.test.ts: tests masked Page name, username and linked account in doctor lines
- packages/marketing-meta/test/meta-writes.test.ts: tests the masked Facebook post id
- spec/features/AR0870-two-marketing-meta-failure-lines-carry-the-text-meta-sent-without-masking-a/findings.md: new file with F1
- test/structure.test.ts: marketing-meta line budget 3240 to 3248

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2404/2477 passed.

## Left open

- Deferred (client summary): F1. The targeting line of `ads show` shows a token that control characters split
- Deferred (client summary): F2. `mask` misses tokens split by invisible characters outside Cc/Cf
