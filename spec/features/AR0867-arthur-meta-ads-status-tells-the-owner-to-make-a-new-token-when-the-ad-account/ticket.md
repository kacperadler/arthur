# AR0867 - arthur meta ads status tells the owner to make a new token when the ad account MANAGE task is what is missing

```json
{
  "id": "AR0867",
  "title": "arthur meta ads status tells the owner to make a new token when the ad account MANAGE task is what is missing",
  "date": "2026-12-25"
}
```

## Description

When Meta refuses to show an ad account's money because one permission on the account is missing, `arthur meta ads status` tells the owner to make a new token, which does not help. `arthur doctor` already names the right step in Business Settings. After this ticket both say the same.

## Goal

The owner would replace a working ads token and still see the same line. Evidence, from the audit of 2026-12-25 at `23bce732` (F1 of AR0841):

- `packages/marketing-meta/src/meta-ads.ts:62-64`, `funds`: for a refused permission, `phrase` keeps Meta's refusal with "generate the system user's token anew ... with it"; only `unshown` names the real step, assigning the task in Business Settings.
- `meta-ads.ts`, `adsStatus`, prints `phrase`; the doctor prints `unshown`.
- `packages/marketing-meta/test/meta-ads.test.ts:109` pins the wrong advice in the `ads status` output, while `:129-135` pins the right one for the doctor.
- The comment at `meta-ads.ts:63` says "A new token grants no task".

- Kind: ux

## Done means

- `arthur meta ads status` prints the doctor's step, assigning the MANAGE task in Business Settings, when that task is what is missing; the row in `meta-ads.test.ts` that pins the old advice is changed and fails before the change.
- The advice for the other refusals (a dead token, error 270, a throttle) and the doctor's line are unchanged.
- `packages/marketing-meta/docs/commands/meta.md` and `packages/marketing-meta/docs/marketing-meta.md` say what `ads status` now prints.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/meta-ads.ts`, `packages/marketing-meta/test/meta-ads.test.ts`, `packages/marketing-meta/docs/commands/meta.md`, `packages/marketing-meta/docs/marketing-meta.md`.

Out:
- The advice for other refusals.

## Decisions

- 2026-12-25: Source: audit spec/quality/2026-12-25.md
- 2026-12-25: Source: F1 of AR0841
- 2026-12-25: Ticket approved by the owner: AR0867, ads status names the right step for a missing permission, budget $2.36; the owner: "AR-D932 yes" (AR-D932)
