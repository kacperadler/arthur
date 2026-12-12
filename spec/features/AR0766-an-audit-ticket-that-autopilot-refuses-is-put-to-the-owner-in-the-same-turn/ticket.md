# AR0766 - An audit ticket that autopilot refuses is put to the owner in the same turn

```json
{
  "id": "AR0766",
  "title": "An audit ticket that autopilot refuses is put to the owner in the same turn",
  "date": "2026-12-11"
}
```

## Description

Audit tickets that autopilot does not pre-approve sit at `planning` for days with no question to the owner, although he answers each within a minute once asked. This ticket makes the audit-ended procedure ask him, in the same turn, for every ticket left at `planning`.

## Goal

A bug that deleted a commit's files after a failed check waited 9 days for a question the owner answered in 42 s. At least 5 audit tickets from this period have never been put to him at all. The "Waiting for approval" list in the morning report carries no decision id, and coordinator.md:56 requires one before an approval counts. [INFERENCE: I could not read the morning reports.]

Evidence:
- AR0745: filed by the 2026-11-27 audit. The owner was first asked on 12-06 (AR-D753) and approved 42 s later. Stats say 9 days.
- AR0758: filed by the 2026-12-01 audit. Asked on 12-06 (AR-D755) and approved 41 s later. Stats say 5 days.
- AR0755: dated 11-30, asked on 12-06 (AR-D754), approved in 41 s. Stats say 6 days. [INFERENCE: its ticket has no `Source:` line, so I could not confirm it came from an audit.]
- AR0746, AR0747 and AR0748 (11-27 audit), AR0756 (12-01 audit) and AR0762 (12-08 audit) are still `planning`. `spec/decisions.jsonl` has no plan question for any of them.
- By contrast, AR0759 and AR0760 (12-04), AR0761 (12-08) and AR0763 and AR0764 (12-11) were asked on the day they were filed, and each was approved the day it was asked. All 14 plan questions asked in the period were approved.

- Kind: chore

## Done means

- `packages/manage/roles/coordinator/audit-ended.md` step 4 reads as the After above: every ticket left at `planning`, refused by autopilot or never tried, is asked of the owner in the same turn with `arthur decision ask --kind plan`, with its budget from `arthur stats budget`.
- Any test that pins the text of audit-ended.md is updated to the new step; `npm run check` and `npm test` pass.

## Scope

In:
- `packages/manage/roles/coordinator/audit-ended.md`, step 4

Before:
> 4. A bug or cleanup ticket the autopilot criteria let through: `arthur ticket status <id> planned --autopilot`. It either refuses with one `not pre-approved: …` line, leaving the ticket at `planning` for the owner, or records `Pre-approved by policy` under its Decisions, sets it `planned`, and prints the budget to spawn its worker with: spawn it after the commit of step 5, with `--budget` set to that number.

After:
> 4. A bug or cleanup ticket the autopilot criteria let through: `arthur ticket status <id> planned --autopilot`. It either refuses with one `not pre-approved: …` line, leaving the ticket at `planning` for the owner, or records `Pre-approved by policy` under its Decisions, sets it `planned`, and prints the budget to spawn its worker with: spawn it after the commit of step 5, with `--budget` set to that number. Each ticket left at `planning`, refused or never tried, is asked of the owner in this same turn: `arthur decision ask --kind plan --ticket <id> --question '<what it fixes, its kind and budget>' --option 'Approve' --option 'Not yet' --recommend 1`, the budget being the `9 in 10 within` figure your role names. The morning report then carries it as an unanswered question he answers with its id.

Out:
- Any other role, procedure or code.

## Decisions

- 2026-12-11: Source: retro spec/retro/2026-12-11.md
- 2026-12-12: Ticket approved by the owner: AR0766, audit-ended asks the owner the same day for every ticket left at planning, budget $3.04; the owner: "AR-D771 yes" (AR-D771)
