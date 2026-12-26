# AR0875 - A retro's tickets are put to the owner in the same turn

```json
{
  "id": "AR0875",
  "title": "A retro's tickets are put to the owner in the same turn",
  "date": "2026-12-25",
  "budget": 3
}
```

## Description

When a retro ends, the coordinator makes tickets of its proposals but is not told to ask the owner about them, so five from 20 November sat unseen for 35 days. After this ticket the coordinator asks about each in the same turn.

## Goal

fixes already written sat unseen while the same mistakes were paid for again. AR0766 fixed this for audits only. It has to be a sentence, because the question's wording is the coordinator's judgement.

Evidence:
- AR0729 to AR0733: filed by the retro of 20 November and still at `planning` 35 days later. `spec/decisions.jsonl` holds no question for any of them.
- By contrast, AR0750 to AR0753 and AR0766 to AR0768 were asked within a day of their retro. All seven were approved and merged.
- AR0733 (read the full check's output whole) would have applied to nine reviews that lost their results to a filter: AR0764, AR0774, AR0776, AR0779, AR0783 (review 2), AR0784 (reviews 1 and 2), AR0798 and AR0800. The ones I read in full ran `npm test` a second time.
- AR0730 (a survivor stays only when it changes no behaviour) covers AR0810 review-1.md, F1. The worker kept five survivors as untestable on this host, and the reviewer showed how to test them.

- Kind: chore

## Done means

- Step 2 of `packages/manage/roles/coordinator/retro-ended.md` reads as the After below, and the lines on the reply at the end of the file agree with it, the reply at night included.
- Every doc page that describes what follows a retro says it.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

`packages/manage/roles/coordinator/retro-ended.md`, step 2
Before:
> 2. For each proposal but a `Kind: class` one, `arthur ticket new '<title>'`, and fill the ticket from it: `Why it matters` to its Goal with the Evidence under it, `Scope` with its Before and After to its Scope, and its `- Kind:` (`chore`) under the Goal. Write the Description and the Done means yourself, add `- YYYY-MM-DD: Source: retro spec/retro/<file>.md` under its Decisions, the report of step 1, and leave it at `planning`: a change to a role, or a code default, is the owner's, so none gets `--autopilot`. A proposal whose Scope ends `after <id>` or `after proposal <n>` waits for it: `arthur ticket after <new id> <id>`.

After:
> 2. For each proposal but a `Kind: class` one, `arthur ticket new '<title>'`, and fill the ticket from it: `Why it matters` to its Goal with the Evidence under it, `Scope` with its Before and After to its Scope, and its `- Kind:` (`chore`) under the Goal. Write the Description and the Done means yourself, add `- YYYY-MM-DD: Source: retro spec/retro/<file>.md` under its Decisions, the report of step 1, and leave it at `planning`: a change to a role, or a code default, is the owner's, so none gets `--autopilot`. A proposal whose Scope ends `after <id>` or `after proposal <n>` waits for it: `arthur ticket after <new id> <id>`. Ask the owner about each in this same turn: `arthur decision ask --kind plan --ticket <id> --question '<what it changes, and its budget>' --option 'Approve' --option 'Not yet' --recommend 1`, the budget being the `9 in 10 within` figure your role names; and ask the same for each ticket of an earlier retro still at `planning` that no question names yet.

## Decisions

- 2026-12-25: Source: retro spec/retro/2026-12-25.md
- 2026-12-26: Ticket approved by the owner: AR0875, a retro puts its tickets to the owner in the same turn, budget $2.78; the owner: "AR-D941 yes" (AR-D941)
