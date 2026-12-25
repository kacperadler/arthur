# AR0853 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. Some marketing-meta failure lines hold Meta's text without any token mask

- Kind: security
- Found by: 2026-12-25-worker-4bb19565 (worker), 2026-12-25
- Where: `packages/marketing-meta/src/instagram-post.ts:57`, `packages/marketing-meta/src/ads-changes.ts:105`
- What: both build a thrown line from Meta's text through `text()` alone, which drops control characters and masks nothing: the Instagram container's `status`, and an ad set's `name`. The container's line is rethrown by `instagram-post.ts:41`, kept in the draft by `meta-writes.ts:63` and, for a slot, told and logged by `instagram-slots.ts`; none of these pass the `print` of `meta-command.ts:65` that masks. A token in that text would show whole. Read from those lines, not run.
- Suggestion: mask `instance.hide` in the two lines after `text()`, with a test row each; the marketing-meta line budget is full.
- Budget: 3
- Status: deferred (client summary)

## F2. meta-ads-watch.test.ts failed once under npm run mutate with no mutant applied

- Kind: test
- Found by: 2026-12-25-worker-4bb19565 (worker), 2026-12-25
- Where: `packages/marketing-meta/test/meta-ads-watch.test.ts`
- What: on `c0ea7135`, `npm run mutate` refused: the file failed without any mutant. On the same commit it had passed in `npm test`, then passed alone (14 of 14), and the next `npm run mutate` ran (24 of 24 caught). The refusal names the file only, not the test case or its error.
- Suggestion: run the file repeatedly under load to get the failing case, then make it wait for the state it asserts.
- Status: deferred (client summary)

## F3. cleaning after the sort can leave the tail of a sent value visible

- Kind: security
- Found by: 2026-12-25-review-a0099f0c (review), 2026-12-25
- Where: `packages/dokploy/src/dokploy-api.ts:55`
- What: `dokploy-env.ts:56` sorts the hidden values longest first by raw length, but line 55 shortens them without sorting again. A value padded with spaces or control characters can then mask first inside a longer one. With `"s3cr3t         "` and `"s3cr3t Tail"` hidden, the base printed `params: [hidden]` and the tip prints `params: [hidden]Tail`. It needs one padded value whose cleaned form is part of another value; sorting by length after `hide.map(clean)` fixes it.
- Status: deferred (client summary)
