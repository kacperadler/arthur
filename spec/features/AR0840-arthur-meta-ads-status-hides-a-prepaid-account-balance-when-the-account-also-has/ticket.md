# AR0840 - arthur meta ads status hides a prepaid account balance when the account also has a spending limit

```json
{
  "id": "AR0840",
  "title": "arthur meta ads status hides a prepaid account balance when the account also has a spending limit",
  "date": "2026-12-21"
}
```

## Description

A prepaid Meta ad account with a spending limit shows only the limit and what was spent in `arthur meta ads status` and its doctor line, never the prepaid funds left, so no agent can see an account running out of money before Meta's own email says so.

## Goal

- Kind: fix

Evidence (a project agent's finding, 2026-12-21 09:38): on a prepaid ad account topped up with 500 PLN, Meta warned the owner that the prepaid funds were almost gone, while `arthur meta ads status` printed `spending limit 500 PLN, spent 65.06 PLN` and `payment method: on file (funding_source)`, with no balance.

Cause: `packages/marketing-meta/src/meta-ads.ts:45-48`, `limit()`, returns the spending limit when `spend_cap` > 0 and reaches the `prepaid, balance ...` phrase only when there is none, so a prepaid account with a limit never shows its balance. A second doubt for the worker to settle against Meta's Marketing API reference: the `balance` field of an ad account is documented as the bill amount due, and the prepaid funds left may sit elsewhere (`funding_source_details`); the line must show the funds left, from the field Meta documents for them.

## Done means

- For an account with `is_prepay_account` true, `arthur meta ads status` and the doctor's ads line show the prepaid funds left, read from the field Meta's reference documents for them (named with its page and the date read in a code comment), whether or not the account also has a spending limit; an account without a limit and not prepaid still reads `no spending limit`.
- Tests in `packages/marketing-meta/test/meta-ads.test.ts`, with a fake Meta answering every field of the documented shape: prepaid with a limit (fails before the change), prepaid without a limit, a limit without prepaid, neither, and a prepaid answer missing the funds field.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/marketing-meta/src/meta-ads.ts`: `limit()`, and `FIELDS` if the funds come from another field.
- `packages/marketing-meta/test/meta-ads.test.ts`.
- `packages/marketing-meta/docs/commands/meta.md` if it quotes the line.

Out:
- The start check of `arthur meta ads start` (`ads-commands.ts:122`), which already lets a prepaid account start.
- A notice when the funds run low: a new behaviour, its own ticket if the owner wants one.

## Decisions
- 2026-12-21: Ticket approved by the owner: AR0840, arthur meta ads status shows a prepaid account funds left, budget $9.87, started now; the owner: "AR-D898 yes" (AR-D898)

