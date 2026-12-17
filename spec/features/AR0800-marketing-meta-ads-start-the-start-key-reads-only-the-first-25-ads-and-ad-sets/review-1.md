# AR0800 - Review 1

- Job: 2026-12-16-review-d4e17ab6
- Branch: arthur/2026-12-16-worker-5962575d
- Commit reviewed: 443aee2ec3e853d4d90f7cc204a6250bca9f9c52
- Verdict: FAIL

## Final message

I'm failing this branch. The paged read can still loop forever, although the code comment and the worker's message both say it cannot. Your other four money points hold.

## Findings

1. **`packages/marketing-meta/src/ads-commands.ts:53-64`: the read can still loop forever.** `every()` stops only when `paging.next` is missing, the `after` cursor is missing, or `next === after`. That last test only compares with the cursor just asked. So two kinds of broken answer from Meta, or from the configured `apiUrl`, keep it reading with no end:
   - Cursors that take turns (A, B, A, B, ...): no page repeats the cursor it was asked with.
   - A server that keeps sending a fresh cursor and a `next`.

   I found this by reading the code; I did not run it. Each loop is a GET (`ads_read`), so no money is spent, but `ads show` and `ads start` hang and `list` keeps growing. The comment on line 54 says "a cursor Meta repeats ends the read, which cannot loop forever". The worker's message says "a broken answer can't loop forever". Neither is true. The review criteria fail a branch whose claims don't match the code, and a comment that misleads about a safety property. The fix is small: remember every cursor seen and stop on any repeat. Or cap the number of pages at what the record's ad set and ad count allows, which `readBack` can see through `kept`. Then add a test where the cursors take turns.

## The points you asked about
- **(1) Every page is read, and the token stays out of URLs and output.** Holds. The next page is asked on `apiUrl` with `after` and the same Bearer header. The `paging.next` URL is never used, so the token never goes into a URL. The ticket asked for "follow `paging.next` on graph.facebook.com, or ask with a limit above the count". This is a different method, and the worker's message gives the reason (the token in `next`). It has the same effect and the token stays safer, so I accept the change. Not looping does **not** hold: see finding 1.
- **(2) Id check.** Holds. It runs at `ads-commands.ts:35-38`, before `start()`. A sorted list of ids is compared, so a missing, added or repeated id is refused. The six test rows show no POST and `uses` empty.
- **(3) Key fields.** Holds. There is one test per field, each changed after `show` and each refused before any POST:
  - campaign: `objective`, `special_ad_categories` and `status` (a loop at test:392-395)
  - ad set: `status`, `dsa_payor` and `dsa_beneficiary`, inside the twelve-field loop
  - ad: `status` and `adset_id`
- **(4) Old keys.** Holds. The hash's first line changed from `spend_cap:` to `campaign:`, so every key shown before this change hashes differently. The existing "hash that differs" refusal then stops it before any POST.
- **(5) Line budget.** Holds. The Decision raising it from 1665 to 1681 (+16) is in the ticket on main (b8c36c77), and `test/structure.test.ts:42` holds 1681.

## Notes
- (minor) packages/marketing-meta/src/ads-commands.ts:36: one list for both edges. Ad set ids and ad ids are compared as one list, so an id that moved from one edge to the other would pass. Meta ids are unique across objects, so this is unlikely.
- (minor) packages/marketing-meta/src/ads-commands.ts:55: no `limit` is sent. Meta's default of 25 per page sets how many requests are made. A `limit` would cut the number of pages; correctness is the same.

## Checks run (on 443aee2e)
- `npm run check`: tsc, no errors.
- `npm test`: 2101 tests, 2036 pass, 0 fail, 65 skipped. My first run's output was not captured (my grep pattern missed it), so I ran it a second time; the counts above are from that run.
- `npm run mutate`, two runs:
  - Run 1: `33 mutants, 33 caught, 0 survived; 21 not run (time)`.
  - Run 2: `44 mutants, 44 caught, 0 survived; 10 not run (time)`.

  I did not do the third run, so 10 mutants are still unrun on my side. I can't confirm the worker's `54 mutants, 54 caught, 0 survived`.
- `df -i /`: about 5.1M free inodes before and after; no fast drop.

FAIL