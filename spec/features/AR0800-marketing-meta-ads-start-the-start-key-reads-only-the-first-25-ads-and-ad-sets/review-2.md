# AR0800 - Review 2

- Job: 2026-12-17-review-b0f36ab8
- Branch: arthur/2026-12-16-worker-5962575d
- Commit reviewed: 5c1de542701d216a2b2aa9017283d708490b842e
- Verdict: PASS

## Final message

I found nothing that blocks the merge. I only reviewed the page cap added in 5c1de542 (`every()` in `packages/marketing-meta/src/ads-commands.ts:51-64`), as you asked.

**Real campaigns are not cut.** The record holds N items (N ≥ 1). Meta's default 25 per page fills at most ⌈N/25⌉ pages, plus one empty last page at most. That is never more than N + 1, the limit `page <= most` allows. The 2-ads-on-three-pages row (`[undefined, "c0", "c1"]`, ending in the ask line) tests exactly that limit, and it passes. The 30-ad-set / 30-ad row (two pages of 25) also passes under the cap.

**Alternating and ever-fresh cursors are refused.** Test 11 in `meta-ads-campaign.test.ts` covers both:
- cursors taking turns (A, B, A, …) are refused after exactly `[undefined, "A", "B"]`;
- a fresh cursor each page is refused after `[undefined, "f1", "f2"]`.

Both refusals print the one-line message, with no POST and no decision used. The ad sets edge is refused the same way through `ads show`. The throw comes after the loop, so neither `readBack` nor `start` goes on.

**The comment matches the code.** Lines 51-52 say that 25 come a page by Meta's default, since no `limit` is sent. They also say the next page is asked by its `after` cursor and never at the `paging.next` URL, and that a page past `most + 1` is refused. The code does exactly that. The error line in `docs/commands/meta.md` matches the message the tests check.

## Notes
- (risk) packages/marketing-meta/src/ads-commands.ts:54: the cap assumes Meta never sends an empty page before the last one. Meta's cursor paging docs say a page may hold fewer items than asked, or none, and still name a next page. A real campaign would then be refused (never started wrongly) until it is read again.
- (minor) packages/marketing-meta/src/ads-commands.ts:54: with `most` = 0, a first page that names a next page is refused at once. This should not happen, since `create` makes at least one ad set and ad.

## Checks (on 5c1de542)
- `node --import @arthur/core/testing --test packages/marketing-meta/test/meta-ads-campaign.test.ts`: 13 tests, 13 pass, 0 fail.
- Hand mutation `page <= most` → `page <= most + 1`: test 11 fails (12 pass, 1 fail). I restored it with `git checkout`, and `git status` was clean.
- `npm run check`: 0 TS errors.
- `npm test`: 2101 tests, 2036 pass, 0 fail, 65 skipped. Free inodes on `/` fell by about 31k over the 730 s run (5016806 → 4985310), which is not fast.
- I did not run `npm run mutate`, to stay within the budget you set.

PASS