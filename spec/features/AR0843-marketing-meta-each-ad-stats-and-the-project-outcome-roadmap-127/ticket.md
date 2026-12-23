# AR0843 - marketing-meta: each ad stats and the project outcome (roadmap 127)

```json
{
  "id": "AR0843",
  "title": "marketing-meta: each ad stats and the project outcome (roadmap 127)",
  "date": "2026-12-21"
}
```

## Description

Roadmap entry 127: `arthur meta ads stats` prints each ad's numbers per day and since its start (spend, impressions, reach, link clicks, the result it optimizes for and its cost), beside the project's own sign-ups from its outcomes command. The owner and the project's agent read how each ad does without opening Ads Manager.

## Goal

Roadmap 127 in `spec/roadmap.md` (the AR0773 plan, Approach: Stats), word for word: what it Delivers and its Done means are this ticket's.

- Kind: feat

## Done means

- Roadmap 127's Delivers, built, and each edge case of its Done means tested against the fake host and the plugin's fake Graph and Marketing APIs, the shapes file gaining each route it calls, each read from Meta's reference pages with the date.
- Reach since the start is asked of Meta, never summed from days; an ad with no delivery prints zeros, never a division by zero.
- The docs describe the new commands and the owner's smoke run.
- No money moves in any test, and the worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- The plugin's line budget in `test/structure.test.ts`, its raise recorded below (about 120, as roadmap 127 says).

Out:
- Changes, the money watch (roadmap 128, AR0845) and judging the ads (roadmap 129, AR0846).
- Campaigns Arthur did not create and past date ranges of the whole account: AR0844.

## Decisions
- 2026-12-22: Ticket approved by the owner: AR0843, each ad stats beside the project sign-ups (roadmap 127), budget $16.60, started after the weekly usage reset; the owner: "AR-D902 yes, AR-D904 yes, AR-D905 yes - but start after weekly reset" (AR-D902)
- 2026-12-23: Line budget: marketing-meta's line budget in test/structure.test.ts rises by 180, from 2048 to 2228, for `ads stats` and the outcomes command; the ticket estimated about 120.
