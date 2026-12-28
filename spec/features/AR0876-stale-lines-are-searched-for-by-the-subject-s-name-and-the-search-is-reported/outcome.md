# AR0876 - Outcome

- Merged: 2026-12-28, `ef6b1c21`
- Branch: arthur/2026-12-27-worker-735bce2e
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $1.22, reviews $0.75; review rounds 2

## What went in

- .agents/arthur/criteria/verify.md: step 4 now also has the worker search for stale lines by each changed item's name, taken as plain text, and report each word and its number of hits.
- .agents/arthur/criteria/review.md: the stale-line FAIL rule points to `verify.md` step 4 for how to search.
- spec/features/AR0876-stale-lines-are-searched-for-by-the-subject-s-name-and-the-search-is-reported/findings.md: new file with F1, the faults in the first search command, marked fixed in `ebefb5d6`.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2473/2546 passed on the second run; the first failed, 2472/2546 passed.

## Left open

- Deferred (client summary): F2. The reviewer's stale-line search now skips some file types
