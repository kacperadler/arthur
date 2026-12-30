# AR0885 - Two arthur meta ads create of one brief at once make two campaigns on Meta, and the record keeps one

```json
{
  "id": "AR0885",
  "title": "Two arthur meta ads create of one brief at once make two campaigns on Meta, and the record keeps one",
  "date": "2026-12-29"
}
```

## Description

Two runs of `arthur meta ads create` for the same brief at the same time make two campaigns on Meta, and Arthur remembers only one. After this ticket the second run is refused in one line.

## Goal

A project's lead and its marketing agent may both run this command. The extra campaign is paused and spends nothing, but no Arthur command shows or deletes it. Evidence, from the audit of 2026-12-29 at `6d2368c9`, on the fake Graph API:

- `packages/marketing-meta/src/ads-campaign.ts:130` reads the record, the account is then read from Meta, and `:162` claims the names. Nothing locks the campaign in between.
- `packages/marketing-meta/src/ads-names.ts:13`: `refuseTaken` skips the campaign's own name, so the second run is not refused.
- Reproduced: two runs of one brief sent 2 campaign POSTs. Both exited 0 and said "created paused", with ids ending `...0001` and `...0002`.
- `packages/marketing-meta/src/ads-add.ts`, `addAd`, has the same gap between its check for an earlier ad and its POST. Inferred, not run: two runs at once can make two ads.

- Kind: fix

## Done means

- Of two `ads create` of one brief at once, one makes the campaign; the other sends nothing to Meta, exits 1 and prints one line naming the campaign and the process that holds it. The test fails before the change with 2 campaign POSTs.
- The same holds for two runs that add an ad to one campaign.
- `ads discard` during a create or an add is refused the same way, and the campaign's record stays.
- A lock left by a dead process is taken over, and neither `ads discard` nor a refused claim of names removes a lock that is held; a test for each.
- The `ads create` paragraph of `packages/marketing-meta/docs/commands/meta.md` says this.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`: `ads-campaign.ts`, `ads-add.ts` and `ads-commands.ts` (`discard`), one lock per campaign for the whole run, with `takeLock` from `@arthur/core/lock`, its file outside the campaign's own folder.
- `packages/marketing-meta/test/meta-ads-campaign.test.ts` and `meta-ads-changes.test.ts`, and `packages/marketing-meta/docs/commands/meta.md`.

Out:
- Splitting `ads-campaign.ts` (F3 of AR0866), which changes no behavior.

## Decisions

- 2026-12-29: Source: audit spec/quality/2026-12-29.md
- 2026-12-29: Source: F2 of AR0866
- 2026-12-29: Ticket approved by the owner: AR0885, the second of two simultaneous ads create of one brief is refused, budget $9.69; the owner: "AR-D960 AR-D961 AR-D962 AR-D963 AR-D964 AR-D965 AR-D966 AR-D967 AR-D968 AR-D969 AR-D970 AR-D971 AR-D972 yes" (AR-D962)
- 2026-12-30: Line budget: marketing-meta goes from 3800 to 3850 (`test/structure.test.ts`): the package counts 3812 lines with the per-campaign lock. `ads-commands.ts` goes from 215 to 220 lines, still yellow, as it takes the lock for create and discard.
