# AR0783 - Review 1

- Job: 2026-12-15-review-5da21eaf
- Branch: arthur/2026-12-15-worker-2047f6d2
- Commit reviewed: 1872f283f723fc980536de28a18be8689c247874
- Verdict: PASS

## Final message

I found nothing that blocks the merge. Two things need the owner's decision when he merges: the ads token appears in one URL, and the line budget rose by 280 when the ticket allowed about 120.

**The ads token**
- The token is sent as `Authorization: Bearer` on every ads call, through `adsView` in `graph-api.ts:42`. Redirects are refused (`redirect: "error"`). `paging` is never read, so `paging.next` is never printed or followed (covered by the test at `meta-ads.test.ts:102`).
- Every failing line runs through `fail()` and every printed line through `print` at `meta-command.ts:77`. Both replace each token in `hide` with `[token]`, and `hide` holds both the Page token and the ads token (`marketing-meta.ts:81`).
- **Exception:** `tokenHealth(adsView(instance))` at `meta-ads.ts:62` and `:106` calls `debug_token?input_token=<ads token>`. So the ads token does go into a URL there, which roadmap 125 rules out ("never in a URL"). The owner already put off this same exception for the Page token as AR0774's F2, Meta documents no other form for `debug_token`, and both doc pages say so. That is why I note it rather than fail it. It is a new token in that exception, though, and the merge should record it.

**No writes to Meta**
- `meta-ads.ts` and `meta-stats.ts` import only `call`, which is a GET. `send` is never used in the new code.
- The only file the new code reads is under the plugin's own `.arthur/marketing-meta/ads/<project>/`.

**Refusals**
- Inside a job: the core CLI refuses the whole `meta` command, which is registered without `inJob` (`meta-command.test.ts:181`). That covers the new verbs.
- Another project's agent: the existing actor gate runs before any verb, and the test at `meta-ads.test.ts:153` shows it refusing `ads status`. Usage refusals exit 2 before Meta is asked (`graph.seen` is empty).

**Piece check and currency table**
- `checkAds` (`meta-page.ts:15`) refuses unknown keys, an `act_` id outside 1 to 20 digits, a cap that is not a positive finite number (including `NaN` and `"600"`), an empty or non-string payor or beneficiary, and a bad `outcomes`. It is tested at both ends.
- `MINOR` holds PLN, EUR, USD and GBP. Any other currency is refused before an amount is shown; SEK is tested. A prepaid account with no spending limit shows its balance, per AR-D803, in both `ads status` and the doctor, and is tested.

**Line budget and the vision row**
- `test/structure.test.ts` raises the budget from 900 to 1180, against the "about 120" the ticket and roadmap 125 give. The worker's message gives the reason. The new code covers what roadmap 125 asks for, and I found no code beyond what it needs.
- The raise is not yet in the ticket's Decisions, though the Scope says it must be. It also takes 280 of the roughly 800 that roadmap line 39 plans for entries 125 to 129 together.
- The marketing-meta row in `spec/vision.md` now names ads, `ads?` in the piece and the ads reads.

## Notes
- (security) packages/marketing-meta/src/meta-ads.ts:62: the ads token goes in `debug_token`'s `input_token` URL parameter. This extends AR0774's F2 (deferred by the owner) to a second token. A health check through `/me/permissions` would keep the token out of the URL but loses `expires_at`.
- (risk) test/structure.test.ts:42: the budget rises 900 → 1180 (+280, ticket says about 120) with no entry in the ticket's Decisions. The owner needs to record it, and it shrinks what is left for entries 126 to 129.
- (risk) packages/marketing-meta/src/meta-stats.ts:20: one insights call per post, so `--limit 100` on both networks makes about 200 calls in one run. That can trigger error 17 or 613 throttling, which the code reports in one line but does not avoid.
- (minor) packages/marketing-meta/src/meta-command.ts:28: the one `npm run mutate` survivor ("hunk reverted to the base") is the `SPEC` type annotation only. No test can see a type-only change. The worker reports that reverting it fails `npm run check` with TS2339; I did not rerun that.
- (minor) packages/core/test/env.test.ts:66: this file is not in the ticket's Scope In. It is a test-only addition, and the Done means asks for exactly this env-check test.

## Checks (all on 1872f283)
- `npm run check`: `tsc` printed nothing. The exit code of 1 belonged to my output filter, not to tsc.
- `npm test`: 2075 tests, 2010 pass, 0 fail, 65 skipped. The structure test passes, and no marketing-meta file is listed as yellow.
- `npm run mutate`: 100 mutants, 99 caught, 1 survived (`meta-command.ts:28`, the type-only hunk above), 362 not run because of `--max 100`.
- I made no hand mutations. The checkout is unchanged.

PASS