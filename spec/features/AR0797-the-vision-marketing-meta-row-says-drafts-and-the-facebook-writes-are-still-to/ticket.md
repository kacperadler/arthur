# AR0797 - The vision marketing-meta row says drafts and the Facebook writes are still to come

```json
{
  "id": "AR0797",
  "title": "The vision marketing-meta row says drafts and the Facebook writes are still to come",
  "date": "2026-12-15"
}
```

## Description

The vision's plugin table says marketing-meta's drafts and its publish, schedule, unschedule and delete come with roadmap 123 and 124, though 123 (drafts and the Facebook writes) is merged. After this ticket the row says what is built (the reads, the drafts, Facebook's writes) and that only Instagram's writes come with 124.

## Goal

The vision is what every role ranks work against; here it calls built work still to come.

Evidence (audit `spec/quality/2026-12-15.md`, proposal 4):
- `spec/vision.md:78`: "drafts, and each publish, schedule, unschedule or delete, only on the owner's recorded decision, come with roadmap 123 and 124".
- `README.md:49` already says `arthur meta` keeps drafts and writes on Facebook.
- AR0778 (roadmap 123) merged at `5280bb3f`; `packages/marketing-meta/src/meta-writes.ts` does those writes.

- Kind: docs

## Done means

- The marketing-meta row of `spec/vision.md` names the reads, the drafts and Facebook's publish, schedule, unschedule and delete as built, and only Instagram's writes as coming with 124; it keeps the word "ads" AR0783 adds.
- `npm run check` and `npm test` pass on the clean tip.

## Scope

In:
- `spec/vision.md`, the marketing-meta row only.

Out:
- nothing.
- After AR0783, whose Scope edits the same row.

## Decisions

- 2026-12-15: Source: audit spec/quality/2026-12-15.md
- 2026-12-15: Source: F1 of AR0778
- 2026-12-16: Ticket approved by the owner: AR0797, the vision marketing-meta row rewritten, budget $6.04; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D830)
