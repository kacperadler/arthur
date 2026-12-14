# AR0779 - An approved class answers merge questions that merge and take-main then refuse as not the owner's word

```json
{
  "id": "AR0779",
  "title": "An approved class answers merge questions that merge and take-main then refuse as not the owner's word",
  "date": "2026-12-14"
}
```

## Description

A class of `merge` questions can be proposed and approved, and then answers each matching `arthur decision ask --kind merge` by policy. But every use of a merge decision (`arthur merge --decision`, `--unreviewed`, `--no-ci`, `arthur take-main`) refuses an answer by policy as not the owner's own. So the owner approves a class that can never do what he approved it for, and each matching question is closed by policy before he sees it. Merge questions get the plan rule (AR-D603): no class answers them, and none can be proposed.

## Goal

The owner's approval of a class must mean something; a class that cannot be used must not be offered or approved.

Evidence, from a project agent's report of 2026-12-14:
- A merge-kind class naming "release take main is the" (decided "take main as it is") was proposed, approved by the owner the same day, and answered two take-main questions by policy (`arthur decisions --classes`).
- `arthur take-main --decision <one of them>` then refused: "<id> was answered by policy (<class id>), not by the owner; nothing taken".
- Code: `packages/orchestration/src/decision-classes.ts:47` keeps only `plan` questions out of classes; `packages/orchestration/src/decision-use.ts:46` refuses every use of a decision answered by policy; `packages/orchestration/src/silent.ts:19` already names merge questions (`--unreviewed`, `--no-ci`, `arthur take-main`) as the owner's own decision.

- Kind: fix

## Done means

- `arthur decision ask --kind merge ...` is never answered by policy, whatever class is approved: it stays open for the owner and names no class, as a plan question does. A test asks a merge question after a merge class is approved and finds the log's last record is the ask.
- `arthur decision class propose --kind merge` (and `--kind plan`) is refused, naming why: these questions are only ever the owner's word (AR-D603 and this ticket). A test for each kind.
- A merge class approved before this change answers nothing from then on; `arthur decisions --classes` still lists it as it was recorded.
- `arthur decision --help` says merge and plan questions take no class.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/orchestration/src/decision-classes.ts`: no answer by policy to a merge question.
- `packages/orchestration/src/decision-class.ts`: `class propose` refuses `--kind plan` and `--kind merge`.
- `packages/orchestration/docs/commands/decision.md`: the rule and the refusal.
- `packages/orchestration/test/decisions.test.ts`: the tests above.

Out:
- Letting `arthur take-main` or `arthur merge` accept an answer by policy: that would let a class merge without the owner's word, the opposite of AR0664; only on the owner's own decision, as a ticket of its own.
- Budget classes: a budget answer by policy still sets a budget; only `--budget 0` refuses it, unchanged.

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0779, merge questions are never answered by a class and a merge or plan class cannot be proposed, budget $9.69; the owner: "AR-D791 1" (AR-D791)
- 2026-12-14: AR0779 total budget raised to $14: it runs check, test and mutate on its tip, fixes what fails and goes to review; the owner: "AR-D795 1" (AR-D795)
- 2026-12-14: Merge AR0779; the owner: "AR-D804 1" (AR-D804)
