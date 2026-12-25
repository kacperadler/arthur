# AR0853 - Review 1

- Job: 2026-12-25-review-a0099f0c
- Branch: arthur/2026-12-25-worker-4bb19565
- Commit reviewed: ab072d3d005f093687376171a2f152bb655b83b6
- Verdict: PASS

## Final message

No finding blocks the merge. Both `fail` functions now clean, then mask, then cut, and each Done means point holds. The extra `[hidden]` change in dokploy is outside the ticket's wording, but the worker's final message names it and gives its reason: the same bug, in values the docs promise to hide. That change brings one narrow regression, the first note below.

## Notes

- (security) packages/dokploy/src/dokploy-api.ts:55: cleaning after the sort can leave the tail of a sent value visible. `dokploy-env.ts:56` sorts the hidden values longest first by raw length, but line 55 shortens them without sorting again. A value padded with spaces or control characters can then mask first inside a longer one. With `"s3cr3t         "` and `"s3cr3t Tail"` hidden, the base printed `params: [hidden]` and the tip prints `params: [hidden]Tail`. It needs one padded value whose cleaned form is part of another value; sorting by length after `hide.map(clean)` fixes it.
- (minor) packages/dokploy/src/dokploy-api.ts:55: a sent value of only spaces is no longer masked. The base turned every matching space into `[hidden]`; the tip leaves the text readable. A test covers it, but the final message does not mention this change in output.
- (minor) packages/dokploy/src/dokploy-api.ts:54: when there are values to hide, spaces left around a dropped control character now become one. `a  b \u0001 c` prints `a b c`, where the base printed `a b  c`. The final message says so.

## Checks

All ran on `ab072d3d`, and the checkout is clean afterwards.

- **`npm run check && npm test`:** `tsc` gave no errors. Of 2447 tests, 2381 passed, 0 failed and 66 were skipped. The skip reasons shown are no systemd user manager or refused Unix sockets. These match the worker's counts, and neither changed source file is listed as yellow.
- **`npm run mutate`:** 24 mutants, 24 caught, 0 survived.
- **Mutations by hand**, each restored afterwards and each caught by one or more failing tests:
  - The base `dokploy-api.ts` under the new tests: 2 of 26 fail.
  - The base `graph-api.ts` under the new tests: 1 of 18 fails, so the marketing-meta row fails before the change, as the ticket asks.
  - Cutting before masking in dokploy: 1 of 16 fails.
  - Cutting before masking in marketing-meta: 1 of 18 fails.
  - Not cleaning the hidden values: 1 of 10 fails.
  - Not cleaning the message before hiding: 1 of 10 fails.
- **Base against tip:** I called dokploy's `call` from both versions against a throwaway local server. With the token split by `\u0001` and `\u009b`, the base printed it whole and the tip printed `[token]`. A multi-line value is still hidden whole.
- **Token forms:** both plugins refuse at load a configured token holding a space or a character outside ASCII, so cleaning the text cannot stop those tokens from matching.
- **Docs:** the lines on `[token]` and `[hidden]` in `dokploy.md`, `marketing-meta.md`, `meta.md` and the roadmap still hold, apart from the case in the first note.
- **The worker's F1:** I read `instagram-post.ts:57` and `ads-changes.ts:105`; both put Meta's text into a thrown line with no mask, as it says.
- **Not run:** I did not repeat the worker's run of the real CLI; the tests above go through the command functions.

PASS