# AR0870 - Review 1

- Job: 2026-12-26-review-b0a6021c
- Branch: arthur/2026-12-26-worker-ad2ef99e
- Commit reviewed: 545cab0322073fc46c15cf7146e107d1dbc7a074
- Verdict: PASS

## Final message

No findings block the merge. Both ticket lines mask the instance's tokens, also when control characters split them. The scheduled-post test covers the draft, the notice and the log. I found no thrown or logged line in `packages/marketing-meta/src/` that carries Meta's text without going through `mask`.

- **Scope:** the final message explains the extra masked places, and the ticket's third Done-means point asks for them.
- **Line budget:** the raise from 3240 to 3248 has its reason in the final message.
- **File sizes:** no source file moves into yellow or red.

## Notes

- (risk) packages/marketing-meta/src/graph-api.ts:143: `mask` misses tokens split by invisible characters outside Cc/Cf. A token split by U+034F, U+FE0F or U+3164 came back unmasked, and it looks almost whole on screen. One split by U+2028 or U+2029 also gets through. The ticket asks only for control characters, and the base missed these too. Adding `\p{Default_Ignorable_Code_Point}\p{Zl}\p{Zp}` to the class would cover them.
- (minor) packages/marketing-meta/docs/commands/meta.md:19: the doc claims more than the code does. It says every printed line masks a split token, but F1's `targeting:` line does not yet; this becomes true once F1 is fixed.
- (minor) packages/marketing-meta/src/ads-watch.ts:64: an unrelated comment was removed. It explained why the spend is counted in hundredths; the `* 100` it explained is still there, and the final message does not mention the removal.

## Checks

All ran on `545cab0322073fc46c15cf7146e107d1dbc7a074`.

- **`npm run check && npm test`:** `tsc` printed no errors. 2477 tests: 2411 passed, 0 failed, 66 skipped. The skip reasons shown are no systemd user manager and no Unix sockets in this sandbox.
- **`npm run mutate`, two calls:** the first ended with 63 caught and 25 not run (time). The second finished with 88 mutants, 88 caught, 0 survived.
- **Mutations of `mask` by hand**, each run against the marketing-meta tests and then restored:

| Mutation | Failing tests |
|---|---|
| `\p{Cf}` removed | 3 |
| `\p{Cc}` removed | 2 |
| `*` changed to `?` | 1 |
| Masking after the whitespace replacement in `fail` | 1 |

- **Direct `node -e` run of `mask(text(...))`:** NUL, newline, C1, ESC, zero-width space, BOM, soft hyphen and bidi splits all give `[token]`. The forms that get through are in the risk note, apart from splits by visible text (a space, or the `[0m` left from an ANSI code), which also stay unmasked.
- **The command itself:** not exercised through the real CLI. `npx arthur meta --help` answered `unknown command meta`, because this checkout has no `arthur.config.ts`. The behavior is checked only through the fake host and the fake Graph API.
- **Checkout:** `git status --short` is empty after the mutations.

PASS