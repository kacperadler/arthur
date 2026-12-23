# AR0846 - marketing-meta: judging the ads, proposals, the daily report and /ads (roadmap 129)

```json
{
  "id": "AR0846",
  "title": "marketing-meta: judging the ads, proposals, the daily report and /ads (roadmap 129)",
  "date": "2026-12-21"
}
```

## Description

Roadmap entry 129: `arthur meta ads report` compares the ads of an ad set once each has enough data, says which work and which do not by the project's own sign-ups, proposes changes the owner may approve through roadmap 128's commands, and a daily report and the `/ads` phone command bring it to him.

## Goal

Roadmap 129 in `spec/roadmap.md` (the AR0773 plan, Approach: Judging and When it runs), word for word: what it Delivers and its Done means are this ticket's.

- Kind: feat

## Done means

- Roadmap 129's Delivers, built, and each edge case of its Done means tested against the fake host and the plugin's fake Graph and Marketing APIs, the shapes file gaining each route it calls, each read from Meta's reference pages with the date.
- Nothing is changed on Meta by the report: a proposal is applied only through roadmap 128's commands on the owner's decision.
- The docs describe the new commands and the owner's smoke run.
- No money moves in any test, and the worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- The plugin's line budget in `test/structure.test.ts`, its raise recorded below (about 160, as roadmap 129 says).

Out:
- Video drafts, Reels and Stories (roadmap 133 to 135, AR0847 to AR0849).

## Decisions
- 2026-12-22: Ticket approved by the owner: AR0846, judging the ads, proposals, the daily report and /ads (roadmap 129), budget $16.60, started after the weekly usage reset; the owner: "AR-D902 yes, AR-D904 yes, AR-D905 yes - but start after weekly reset" (AR-D905)
- 2026-12-23: Line budget raised by the branch (54e1905f): marketing-meta 2563 to 2956 (+393; the roadmap estimated about 160), mostly the new files ads-judge.ts, ads-proposals.ts, ads-report.ts and ads-send.ts; the owner is told.
- 2026-12-24: The fix of review 1 (40b2f453) raised it further: marketing-meta 2563 to 2970 (+407 in all).
