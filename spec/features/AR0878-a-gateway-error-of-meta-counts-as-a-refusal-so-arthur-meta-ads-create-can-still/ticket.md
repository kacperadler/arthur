# AR0878 - A gateway error of Meta counts as a refusal, so arthur meta ads create can still make a second campaign or ad set

```json
{
  "id": "AR0878",
  "title": "A gateway error of Meta counts as a refusal, so arthur meta ads create can still make a second campaign or ad set",
  "date": "2026-12-26",
  "budget": 3
}
```

## Description

When a server between Arthur and Meta answers with its own error (a 502 or 504), Arthur reads it as Meta refusing, though the campaign, ad set, ad or post may have been made. After this ticket such an answer counts as one Meta never gave, so nothing is made twice.

## Goal

AR0866 stopped `ads create` from posting again after a lost answer; a gateway's error with a JSON body still gets past it. Evidence, from the code at `91a8cb34`, F1 of AR0866, not reproduced:

- `packages/marketing-meta/src/graph-api.ts`, `request`: a timeout, a dropped connection, a redirect and a body that is not JSON are thrown with the cause `unanswered`. An answer that is JSON but holds no `error` object of Meta falls to the last `throw fail(...)`, which gives no cause.
- `ads-campaign.ts` keeps its note only for the cause `unanswered`, so after such an answer it clears the note and the next `ads create` posts the object again.

- Kind: fix

## Done means

- A write answered with a 5xx status and a JSON body without Meta's `error` object is thrown with the cause `unanswered`, its text as today. A test for `ads create` fails before the change: after such an answer the next run sends nothing and prints the line AR0866 added.
- An error Meta itself answers (with its `error` object), a 5xx one included, is read as today, and so is a 4xx without the object; a test for each.
- `packages/marketing-meta/docs/commands/meta.md` says it where it lists the lost answers.
- The worker never calls the real Meta API.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/graph-api.ts`
- `packages/marketing-meta/test/meta-ads-campaign.test.ts`
- `packages/marketing-meta/docs/commands/meta.md`

Out:
- Meta's own transient errors (codes 1 and 2): they stay refusals.
- F2 and F3 of AR0866.

## Decisions

- 2026-12-26: Source: F1 of AR0866
- 2026-12-26: Pre-approved by policy: fix from F1 of AR0866, 3 Scope files, budget $3 of the $3 cap
