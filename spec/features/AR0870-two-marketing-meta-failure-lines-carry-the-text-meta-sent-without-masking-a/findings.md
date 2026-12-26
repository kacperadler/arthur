# AR0870 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The targeting line of `ads show` shows a token that control characters split

- Kind: security
- Found by: 2026-12-26-worker-ad2ef99e (worker), 2026-12-26
- Where: `packages/marketing-meta/src/ads-commands.ts`, `shown()`, the `targeting:` line
- What: the line is `JSON.stringify` of the targeting Meta holds, which writes a C0 control character as the six characters `\u0001`, so the print mask does not see the token around it. `mask(["SECRETTOKEN"], JSON.stringify({ name: "SECR\u0001ETTOKEN" }))` returns the string unchanged (run in node).
- Suggestion: clean each string and key of the targeting with `text` before `JSON.stringify`, so the print mask sees the token whole; a test row in `meta-ads-campaign.test.ts`. The key hash (`setLine`) stays as it is.
- Budget: 1
- Status: deferred (client summary)

## F2. `mask` misses tokens split by invisible characters outside Cc/Cf

- Kind: fix
- Found by: 2026-12-26-review-b0a6021c (review), 2026-12-26
- Where: `packages/marketing-meta/src/graph-api.ts:143`
- What: A token split by U+034F, U+FE0F or U+3164 came back unmasked, and it looks almost whole on screen. One split by U+2028 or U+2029 also gets through. The ticket asks only for control characters, and the base missed these too. Adding `\p{Default_Ignorable_Code_Point}\p{Zl}\p{Zp}` to the class would cover them.
- Status: deferred (client summary)
