# AR0840 - Review 2

- Job: 2026-12-21-review-ef58c63f
- Branch: arthur/2026-12-21-worker-d2ac6533
- Commit reviewed: 44134de631ea36afcdf30115c3265d36c99f946b
- Verdict: PASS

## Final message

The fix from review 1 is in and works, so the branch can merge. Breaking the cleaning, the order of the blank check, the refusal handling or the shared money line each makes a test fail. I found nothing that blocks.

**1. Review 1's finding is fixed.** In `funds()` (`packages/marketing-meta/src/meta-ads.ts:59-61`), Meta's `display_string` now goes through `text()` and `.trim()` first, and only then gets the blank check. `text()` (`graph-api.ts:140`) removes characters `\u0000`-`\u001f` and `\u007f`-`\u009f`, so newlines go too. The new rows in `meta-ads.test.ts:96-104` cover control characters, a padded string, a string of only control characters and a `display_string` that is not text. I broke the code by hand three ways, each against `meta-ads.test.ts` and restored afterwards:
- `text(shown).trim()` changed to `shown.trim()`: 1 test fails.
- The old order put back (blank check on the raw string, `text()` after it): 1 test fails.

**2. A refused funds read leaves the rest intact.** `funds()` reads `funding_source_details` in a request of its own and turns any error into `prepaid funds unreadable: <refusal>`. `ads status` still exits 0 and prints its lines. The doctor's account line stays `ok (...)`, which F2 already records. The "funds refused" row (`meta-ads.test.ts:105-110`) checks both the status line and the doctor line. Removing the `.catch(...)` makes 1 test fail.

**3. The original bug is pinned.** I put back the old behaviour, where a spending limit hides the prepaid funds (`cap[0] ?? prepaid[0] ?? "no spending limit"`): 1 test fails. The test checks that only a prepaid account gets the funds request. All five "Done means" cases are rows in the table test, each checked on both the status and the doctor line.

**4. Budget raise 2018 to 2034.** The raise is exact: with the budget set to 2033 the structure test fails with `packages/marketing-meta: has 2034 source lines, over its line budget of 2033`. The worker's message flags it for `outcome.md`, as the styleguide asks. `meta-ads.ts` is about 160 lines, still green.

**5. Scope.** The files beyond the ticket's Scope "In" are the fake, the shape test, the shapes JSON, the campaign test, `marketing-meta.md` and the structure test. Each follows from dropping `balance` from `FIELDS` and adding the funds route, and the final message lists every one. The fake's `ad-account-funds` route is recorded in `fake-shapes.test.ts`, which passes.

## Notes
- (risk) `packages/marketing-meta/src/graph-api.ts:110`: the refusal's next step is wrong for this read (adds to F1). The funds refusal prints `the token lacks the MANAGE task on the ad account; generate the system user's token anew ... with it`. MANAGE is a task given to the system user on the ad account in Business Settings, not a token permission, so making a new token alone may not fix it.
- (minor) `packages/marketing-meta/src/meta-ads.ts:60`: `text()` keeps Unicode format characters (U+200B, U+202E bidi override) in Meta's `display_string`. This is the same helper as every other Meta text, so the behaviour is not new.
- (minor) `packages/marketing-meta/docs/marketing-meta.md:80`, `docs/commands/meta.md:57`, `src/ads-commands.ts:13,120`: still say "limited by its balance" for AR-D803's start check (out of scope). This is accurate in plain words but differs from the branch's new "funds".

## Checks (on 44134de6)
- `npm run check` (tsc): no errors; `npx tsc` exit 0.
- `node --import @arthur/core/testing --test` on `meta-ads.test.ts`, `fake-shapes.test.ts`, `meta-ads-campaign.test.ts` and `test/structure.test.ts`: 49 tests, 49 pass, 0 fail.
- Hand mutations against `meta-ads.test.ts` (13 tests), each restored with `git checkout --`:
  - The three in points 1-3: 1 fail each.
  - `is_prepay_account === true` changed to `!== false`: 0 fail. This one is harmless: Meta always sends a boolean, and the fake does too.
- Budget mutation to 2033 in `test/structure.test.ts`: 1 fail, the message quoted in point 4.
- Not run, as you asked: `npm run mutate` and the full `npm test`.
- The worktree is clean after the mutations (`git status --short` empty).

PASS