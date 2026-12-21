# AR0840 - Outcome

- Merged: 2026-12-21, `51ca9efe`
- Branch: arthur/2026-12-21-worker-d2ac6533
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $4.21, reviews $1.44; review rounds 2

## What went in

- `packages/marketing-meta/src/meta-ads.ts`: `money()` puts the spending limit and, for a prepaid account, `funds()` into one phrase. `funds()` reads `funding_source_details` in its own request and prints its `display_string` cleaned of control characters and trimmed. When there is no text it says the funds are unknown, and when Meta refuses it says they are unreadable. `ads status` and the doctor's ads account line both use this phrase. `balance` is removed from `FIELDS`.
- `packages/marketing-meta/test/meta-ads.test.ts`: a table test of the money line in `ads status` and the doctor. It covers prepaid with and without a limit, a limit without prepaid, neither, a missing, blank, padded, non-text or control-character `display_string`, a refused funds read, and that only prepaid accounts get the funds request.
- `packages/marketing-meta/test/meta-ads-campaign.test.ts`: the prepaid start fixture uses `STORED_BALANCE` instead of `balance`.
- `packages/marketing-meta/test/fake-graph.ts`: the fake account has `funding_source_details` (`FakeFunds`, `STORED_BALANCE`) and no `balance`. It answers `fields=funding_source_details` on the `ad-account-funds` route, using the ads token.
- `packages/marketing-meta/test/fake-shapes.test.ts`: records the `ad-account-funds` route; the account queries no longer ask for `balance`.
- `packages/marketing-meta/test/marketing-meta-shapes.json`: adds the `ad-account-funds` shape with its explanation and date, and drops `balance` from the account shapes.
- `packages/marketing-meta/docs/commands/meta.md`: the `ads status` entry describes the prepaid funds phrase, its source, the cleaning, the unreadable and unknown lines, and that the doctor uses the same phrase.
- `packages/marketing-meta/docs/marketing-meta.md`: setup step 2 says a prepaid account is limited by its funds and that `ads status` shows them from `funding_source_details`, cleaned, which needs the MANAGE task. Step 7 lists the funds among what must show.
- `test/structure.test.ts`: marketing-meta line budget raised from 2018 to 2034.
- `spec/features/AR0840-arthur-meta-ads-status-hides-a-prepaid-account-balance-when-the-account-also-has/findings.md`: F1, the live read and text of the funds are unproven; F2, the doctor says ok while the funds cannot be read.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2198/2271 passed.

## Left open

- Deferred (client summary): F1. The prepaid funds read is unproven on a live account: its task and its text
- Deferred (client summary): F2. The doctor says ok while a prepaid account's funds cannot be read
- Deferred (client summary): F3. the refusal's next step is wrong for this read (adds to F1)
