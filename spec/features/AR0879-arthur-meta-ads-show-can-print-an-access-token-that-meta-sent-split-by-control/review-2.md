# AR0879 - Review 2

- Job: 2026-12-27-review-1fb9f374
- Branch: arthur/2026-12-27-worker-4212790b
- Commit reviewed: 1a0a13be7055c4f39b5e0c7a318bee009b17bebe
- Verdict: PASS

## Final message

No findings that block the merge. `mask` now catches tokens split by any character outside printable ASCII, and by every escape `JSON.stringify` writes. The missing test from review 1 is in place, and it holds both limits of the gap class.

**Done means**
- **Split by U+0001, in a targeting's text and key:** both print `[token]`. The test compares the whole line, and it fails on the base source.
- **U+034F, U+FE0F, U+3164, U+2028 and U+2029:** each is a row in the second test, which also fails on the base source.
- **Targeting without a token:** it prints exactly as `JSON.stringify` writes it, and that test passes on both base and tip.
- **The `ads show` key:** it does not change. `ads-commands.ts` is not in the range, and the key hashes Meta's data without `mask`.
- **Real Meta API:** the new tests use the local fake graph only.

The one file changed outside the Scope's In, apart from the ticket's own `findings.md`, is `docs/commands/meta.md`. The worker's message lists it, and its sentence described the old masking, so it had to change.

## Notes

- (minor) packages/marketing-meta/src/graph-api.ts:146: escapes `JSON.stringify` never writes still split a token. If Meta's own text held a literal `\u001F` in upper-case hex or `\/`, the token around it would not be masked. This is outside the ticket, and review 1 noted it too.

## Checks, all on `1a0a13be`

- **`npm run check && npm test`:** the type check passed. 2534 tests, 2468 passed, 0 failed, 66 skipped. The skips I saw name no systemd user manager or a refused Unix socket in this sandbox. No file in the range is reported yellow.
- **`npm run mutate`:** 23 mutants, 23 caught, 0 survived, none left unrun.
- **Mutations of the gap by hand, against `meta-ads-campaign.test.ts`:** 13 tried, 13 caught.
  - The three that survived review 1 are now caught: `[^!-\x7f]`, `[^"-~]` and `[^!-}]`.
  - Also caught: space no longer a gap, the old `\p{Cc}\p{Cf}` class, `\t` dropped, `\b` dropped, the `\u` escape dropped, its hex limited to digits, the lookahead dropped, each half of the lookahead dropped, and one gap at most.
- **Base `graph-api.ts` under the new tests:** 2 failed, 30 passed. The two failures are the split-token tests.
- **All 1,114,018 code points outside `!` to `~` as the gap:** every one is masked, both raw and through `JSON.stringify` in a key and a value. None of the 94 printable ASCII characters is treated as a gap.
- **Backtracking:** no blow-up. One million spaces and one million backslashes took 13 ms each, and 100,000 near-miss prefixes took 3 ms.
- **The worker's F1:** reproduced. An 8000-character token throws `SyntaxError ... Stack overflow`, and 2000 characters works.
- **Real CLI and Meta API:** not run. `ads show` was exercised only through the plugin's tests on the fake host.
- **Checkout:** every throwaway edit is restored, and `git status --short` is empty.

PASS