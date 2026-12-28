# AR0879 - Review 1

- Job: 2026-12-27-review-3d8feb2a
- Branch: arthur/2026-12-27-worker-4212790b
- Commit reviewed: ca617cf71524f6a01488c36e8cd5c821ee763fb4
- Verdict: FAIL

## Final message

The code on the branch is correct. It fails on one missing test: the upper limit of the new character class is not held by any test, and moving it by one leaks a whole token.

## Findings

1. **`packages/marketing-meta/src/graph-api.ts:146` (tests at `packages/marketing-meta/test/meta-ads-campaign.test.ts:750-758`): no test holds the upper limit of the new gap class.**
   - **Mutation:** `[^!-~]` changed to `[^!-\x7f]`, so DEL (U+007F) no longer counts as a gap. All 284 marketing-meta tests still pass. `npm run mutate` does not reach this mutation.
   - **Why it matters:** with that mutation, a token split by U+007F is no longer masked.
     - `failed()` prints `instance x: SECRETTOKEN`, because `text` drops the DEL after `mask` has missed the token, which makes it whole again.
     - The targeting JSON keeps the token's characters, with only a raw DEL between them.
   - **Why it fails the branch:** this range replaces `\p{Cc}\p{Cf}` with a hand-written range, so the limit is new here. The review criteria fail a branch when the tests miss "limit moved by one" on a key behavior, and masking is the key behavior of this ticket. The lower limit is held: counting the space as printable fails a test.
   - **Fix:** add `"\u007f"` to the `gap` list at line 754. I tried it: the row passes on the tip and fails under the mutation.
   - **Same gap, harmless direction:** `[^"-~]` and `[^!-}]`, which treat `!` or `~` as a gap, also survive all 284 tests. They only mask too much. A row asserting that a token split by `!` and by `~` prints unchanged would hold both.

## Notes

- (minor) packages/marketing-meta/src/graph-api.ts:146: very long gaps now throw. A token's first character followed by 20 million spaces makes `mask` throw `RangeError: Maximum call stack size exceeded`; the base handled it. One million spaces still works, and the error does not quote the token.
- (minor) packages/marketing-meta/src/graph-api.ts:146: only the escapes `JSON.stringify` writes are seen through. Escapes Meta might write itself inside a string, such as `\u001F` in upper-case hex or `\/`, still split a token. This is outside the ticket.

## Checks, all on `ca617cf7`

- **`npm run check && npm test`:** the check passed. 2534 tests, 2468 passed, 0 failed, 66 skipped. The skips name no systemd user manager or a refused Unix socket.
- **`npm run mutate`:** 23 mutants, 23 caught, 0 survived, none left unrun.
- **Base `graph-api.ts` swapped in, marketing-meta tests:** 2 failed, 282 passed. The two are the split-token tests, as the worker claims.
- **Mutations of the gap by hand, marketing-meta tests:**
  - Caught: space not a gap, anything a gap, each of `\b \f \n \r \t` dropped, the `\u` escape dropped, its hex limited to digits, the lookahead dropped, each half of the lookahead dropped, and one gap at most.
  - Survived: the three in finding 1.
- **Every code point outside `!` to `~` as the gap, raw and through `JSON.stringify`:** all masked, lone surrogates and doubly encoded JSON included.
- **Backtracking:** no blow-up. One million spaces took 11 ms, one million backslashes 10 ms, and a repeated-character token with near misses 70 ms.
- **Worker's F1:** reproduced at 8000 characters; 4000 works.
- **Compile cost:** a 200-character token took 2.6 ms on the tip against 17.9 ms on the base. The direction of the worker's claim holds.
- **`ads show` key:** `ads-commands.ts` is unchanged in the range, and the key hashes Meta's data without `mask`.
- **Real CLI and Meta API:** not run. `ads show` was exercised only through the plugin's tests on the fake host.
- **Checkout:** every throwaway edit was restored, and `git status --short` is empty.

FAIL