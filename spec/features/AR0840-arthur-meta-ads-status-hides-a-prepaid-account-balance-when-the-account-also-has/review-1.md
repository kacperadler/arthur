# AR0840 - Review 1

- Job: 2026-12-21-review-3fce25ce
- Branch: arthur/2026-12-21-worker-d2ac6533
- Commit reviewed: c236cba65e4891dec9c08eddbd37e1f53b4a91c6
- Verdict: FAIL

## Final message

The branch fails review on one finding: Meta's payment-method text is cleaned of control characters, but no test checks it.

## Findings

1. **`packages/marketing-meta/src/meta-ads.ts:61`: no test covers the control-character cleaning (mutation survived).**
   - `funds()` prints `text(shown.trim())`. `text()` (`graph-api.ts:139`) strips C0/C1 control characters from `display_string`, which is Meta's text.
   - Mutation: `text(shown.trim())` → `shown.trim()`. All 110 marketing-meta tests still pass.
   - So escape sequences or newlines in Meta's text could reach `ads status` and the doctor line without any test failing. Cleaning output from an outside service is a key protection, so this is a fail under the review criteria.
   - Order bug at `meta-ads.ts:60-61`: the blank check runs on the trimmed string before cleaning. A `display_string` made only of control characters (`"\u001b\u0007"`) passes the check and prints `prepaid funds  (funding_source_details)`, an empty phrase, instead of `prepaid funds unknown: …`. I confirmed this with a node one-liner using the same regex.
   - Fix: clean first, then test for blank (`const shown = text(...)`, then `shown.trim() === ""`). Add two table rows to `meta-ads.test.ts`: a display string with an embedded escape, and one made only of control characters.

## The risks you named
- **Refused `funding_source_details` request:** the rest of both lines survives. `funds()` makes its own `call` with `.catch`, so any refusal, throttle or timeout only replaces the funds phrase. The account read, payment-method line, campaigns and the `ads start` check do not depend on it. The 200-refusal row checks the status line (exit code 0) and the doctor line.
- **Fake's shape:** `ad-account-funds` answers `{funding_source_details:{id,display_string,type},id}`. I checked this against Meta's ad account reference today:
  - `balance` is "Bill amount due for this Ad Account".
  - FundingSourceDetails lists ID, DISPLAY_STRING, TYPE (20 = STORED_BALANCE), plus COUPON/COUPONS.
  - The field needs the MANAGE task.

  Leaving out COUPON/COUPONS is explained in the shapes file's `how`. `fake-shapes.test.ts` passes.
- **Budget raise to 2034:** it is exact. With the budget set to 2033, the structure test fails with `packages/marketing-meta: has 2034 source lines`. The separate request (needed so a refusal does not break the account read) and its comment account for the added lines. The worker's message asks for the raise to appear in `outcome.md`.

## Notes
- (risk) packages/marketing-meta/src/meta-ads.ts:144: the doctor says "ok" while the funds can't be read. A prepaid account with no limit whose funds are refused still gets `ok (PLN, prepaid funds unreadable: …)`: the line starts "ok" but contains a refusal.
- (minor) packages/marketing-meta/docs/marketing-meta.md:61: mixed wording. It still says "limited by its balance" in the same sentence that now names `funding_source_details`; `meta.md:30` says "limited by its funds". Lines 80 and `meta.md:57` describe `ads start`, which is out of scope.
- (minor) F1 adds nothing new; the live smoke run it names is still the only proof that `display_string` holds an amount.

## Checks (on c236cba6)
- `npm run check`: tsc, no errors.
- `meta-ads.test.ts`, `meta-ads-campaign.test.ts`, `fake-shapes.test.ts`, `test/structure.test.ts`: 49 tests, 49 pass, 0 fail.
- All marketing-meta tests with the cleaning mutation applied: 110 tests, 110 pass. The mutation survived; I restored the file with `git checkout`.
- Structure test with the budget at 2033: 1 fail, `has 2034 source lines`. Restored.
- `npm test` was not run, following your instruction to run single files only. `npm run mutate` was not run either.

FAIL