# AR0767 - An audit's Scope keeps In every place the defect lives

```json
{
  "id": "AR0767",
  "title": "An audit's Scope keeps In every place the defect lives",
  "date": "2026-12-11"
}
```

## Description

Three audit tickets of this period left a file with the same defect in their Scope's Out, so each came back as a finding, a new ticket and another round of approval, work and review. This ticket tells the auditor to keep every place the defect lives in a proposal's In, and to leave in the Out only what the Goal does not need.

## Goal

A worker obeys the Out (worker.md: "a fix the ticket's Scope … rules out" is not its to decide). A defect left in an Out file therefore comes back as a finding, a ticket and another round. Code cannot judge whether two files share a defect, so this has to be a sentence. The auditor reads it as it writes each Scope, and the coordinator copies that Scope into the ticket word for word (audit-ended.md step 2).

Evidence:
- AR0745 (audit 2026-11-27): its Out says "Recovering a merge that died half done: already handled by `merge-recovery.ts`", but that file runs the same `git update-ref HEAD` move (`merge-recovery.ts:34,37`). The worker filed F1 (the wrong branch is moved; Where names both files) and F2 (the move now exists twice), which became AR0761 and AR0763.
- AR0761 (audit 2026-12-08): its Out says "`merge-recovery.ts`, which does not know main's name", although its own source, F1 of AR0745, names `merge-recovery.ts:34` and says "the same in `recoverMerge`". This led to its F1 and then to AR0763, now in progress.
- AR0759 (audit 2026-12-04): its Goal is that no log line carries the secret, but its Out says "Redacting `command-ran` arguments in general". F1 then showed a refused secret still logged by `cli.ts:50`, which became AR0764.
- Repeats digest: 10 of 22 tickets came from a finding. The longest chain is AR0763 ← AR0761 ← AR0745 ← AR0738. The extra links cost 3 owner approvals and 2 merge questions (AR-D760 to D763, D767 and D768), plus a worker and a review each.

- Kind: chore

## Done means

- `packages/manage/roles/auditor.md`, the paragraph "Each proposal becomes a ticket", reads as the After above.
- Any test that pins the auditor role's text is updated; `npm run check` and `npm test` pass.

## Scope

In:
- `packages/manage/roles/auditor.md`, the paragraph "Each proposal becomes a ticket"

Before:
> Each proposal becomes a ticket: `Why it matters` its Goal, the Evidence under it, `Scope` its Scope; the coordinator writes its Description and Done means. When a proposal must wait for another ticket, or for another of your proposals, end its Scope with `after AR0060` (or `after proposal 2`); the coordinator sets it with `arthur ticket after`.

After:
> Each proposal becomes a ticket: `Why it matters` its Goal, the Evidence under it, `Scope` its Scope; the coordinator writes its Description and Done means. The Scope's In holds every place the Evidence's defect lives, including the same call or pattern in another file and each file a finding it takes up names under `Where:` (search for them). Its Out holds only what leaves the Goal met, each with the ticket or finding that carries it: a worker obeys the Out, so a defect left there comes back as a finding and a ticket of its own. When a proposal must wait for another ticket, or for another of your proposals, end its Scope with `after AR0060` (or `after proposal 2`); the coordinator sets it with `arthur ticket after`.

Out:
- Any other role, procedure or code.

## Decisions

- 2026-12-11: Source: retro spec/retro/2026-12-11.md
- 2026-12-12: Ticket approved by the owner: AR0767, the auditor keeps every file with the defect in the Scope In, budget $3.04; the owner: "AR-D772 yes" (AR-D772)
