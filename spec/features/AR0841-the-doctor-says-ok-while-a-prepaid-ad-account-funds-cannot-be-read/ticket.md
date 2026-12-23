# AR0841 - The doctor says ok while a prepaid ad account funds cannot be read

```json
{
  "id": "AR0841",
  "title": "The doctor says ok while a prepaid ad account funds cannot be read",
  "date": "2026-12-21"
}
```

## Description

When Meta refuses to give a prepaid ad account's funds, `arthur doctor` still prints that account's line as `ok (..., prepaid funds unreadable: <the refusal>, ...)`. After this ticket the line is `missing:` and says what to fix, so the owner sees the problem where he checks health.

## Goal

AR0840's finding F2 (review 2026-12-21-review-3fce25ce): `packages/marketing-meta/src/meta-ads.ts:143` builds the account line as `ok (...)` whenever the payment method and the spending limit are fine, and the prepaid funds phrase from `funds()` (`meta-ads.ts:58`) may be `prepaid funds unreadable: ...`, so an ok line holds a refusal. The owner chose on 2026-12-21 that the doctor warns instead.

Finding F3 of the same ticket (`packages/marketing-meta/src/graph-api.ts:110`) belongs here too: for this read the refusal says to generate the system user's token anew, while MANAGE is a task given to the system user on the ad account in Business Settings, so the `missing:` line names that step, not a new token.

`arthur meta ads status` is unchanged: it keeps printing the funds phrase as today. Delivery stays bounded either way (AR-D803 counts a prepaid account as limited by its funds).

- Kind: fix

## Done means

- `arthur doctor` prints the ad account line as `missing: prepaid funds unreadable: ...` when Meta refuses `funding_source_details` on a prepaid account, naming the step that fixes it: assign the system user the ad account with the task that grants MANAGE, in Business Settings. A test in `packages/marketing-meta/test/meta-ads.test.ts` against the fake Graph API fails before the change and passes after.
- When Meta answers `funding_source_details` with no `display_string` (`prepaid funds unknown: ...`), the line is `missing:` too, with its own test.
- A prepaid account whose funds Meta does give stays `ok (...)` as now, its existing test still passing; a non-prepaid account's line is unchanged.
- `packages/marketing-meta/docs/marketing-meta.md` says what the doctor's account line shows for unreadable prepaid funds.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/marketing-meta/src/meta-ads.ts`: the doctor's account line is `missing:` when the funds phrase is unreadable or unknown.
- `packages/marketing-meta/test/meta-ads.test.ts`: the tests above.
- `packages/marketing-meta/docs/marketing-meta.md`: the doctor line and the step that fixes it.

Out:
- `arthur meta ads status` output: unchanged.
- Parsing Meta's funds text into a number: not needed, the text reads well (the live check on 2026-12-21 showed `Dostępne saldo (428,71 zł (PLN))`).
- The wording of other refusals in `graph-api.ts`: only this read's next step changes, inside `meta-ads.ts`.

## Decisions
- 2026-12-21: Ticket approved by the owner: AR0841, the doctor warns when a prepaid ad account funds cannot be read, budget $9.87, after the usage reset; the owner: "AR-D899 yes" (AR-D899)

- 2026-12-23: Line budget: marketing-meta's line budget in test/structure.test.ts rises by 14, from 2034 to 2048, for the doctor's `missing:` account line and the `cause: "denied"` of a permission refusal; the package was at exactly its budget before the ticket.
