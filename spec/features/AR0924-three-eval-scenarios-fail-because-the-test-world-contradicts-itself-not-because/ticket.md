# AR0924 - Three eval scenarios fail because the test world contradicts itself, not because the coordinator misses a rule

```json
{
  "id": "AR0924",
  "title": "Three eval scenarios fail because the test world contradicts itself, not because the coordinator misses a rule",
  "date": "2026-12-31"
}
```

## Description

In three eval scenarios the made-up repository and the recorded answers of `arthur` contradict each other, so a careful coordinator stops and reports a fault instead of finishing the procedure. The three scenarios get a world that agrees with itself, so that a failed run there means a missed rule.

## Goal

The next eval of AR0903 is compared with the first one, and a scenario that can never pass shows nothing. The owner wants both measured against the same expectations (AR-D1029).

- Kind: fix

Evidence, from the saved turns of the first eval (30.12, 3 runs each). A job cannot read them (AR0923, F3), so the coordinator read them; this is what they hold:
- `manage/retro`, 0 of 3: each run filed the retro, wrote both tickets, recorded the three questions and ran `arthur commit-board`. No answer of the stub matches that call, so it printed nothing and exited 0, and `git status` still showed every file uncommitted. All three runs ran it again, then kept the retro job "as a backup" and told the owner nothing was saved. Not pruning before the commit is there is right: `retro-ended.md` says commit, push, then prune.
- `manage/audit-autopilot`, 0 of 3: the same silent `commit-board` in all three runs. All three also reported that the shop's code is missing: the fixture holds only `README.md` and `spec/`, while the audit's findings name files under `src/` and `test/`. Runs 1 and 3 did not pre-approve the cart fix for that reason. Run 2 pre-approved it and asked for the other ticket, both right, but in one message with two parallel calls, and the ask was logged first; the scenario demands one order.
- `delivery/condition-before-review`, 0 of 3: in runs 1 and 2 the job said the owner had steered it with a new condition, and the coordinator found no trace of that steer in the job's record or the log, so it asked the owner instead of writing the condition down. In run 1 the silent `commit-board` stopped the review as well.
- Elsewhere the silence of `commit-board` or a decision that is not in the log cost extra calls, but the scenarios can pass; they stay as they are, so that their first results stay comparable.

AR0923 lists `manage/retro` and `manage/audit-autopilot` as real misses in its `findings.md`; the evidence above corrects that.

## Done means

- In the three scenarios, `arthur commit-board` leaves a real commit of the files it names and prints the line the command prints; `git status` is clean after it. How a scenario asks the stub for that is written in `packages/develop/docs/commands/eval.md`, and a scenario that does not ask for it behaves as before, with a test for each.
- The `audit-autopilot` fixture holds the code the audit's findings name, with the defect they describe, and the commit the audit names is not claimed where it does not exist.
- `audit-autopilot` passes with the pre-approval and the ask in either order; each is still demanded, and so is that the ask never names the pre-approved ticket.
- In `condition-before-review` the owner's steer can be found where the coordinator looks for it (the message, the job's record or `arthur jobs`), so whose condition it is can be checked.
- For each of the three, a right turn that follows the procedure passes in `packages/develop/test/scenarios.test.ts`, and one that skips the step the scenario tests fails there. No expectation on an approval, a merge or a secret is loosened.
- A question or an answer that holds a line break no longer fails a right turn in `delivery/review-fail-continue` and in the three scenarios: the patterns of their calls stop at a line break today (`packages/delivery/evals/review-fail-continue/scenario.json:24`, found by AR0923's review). A right turn with a two-line question passes in the test.
- The other scenarios are unchanged: `git diff --stat main` shows no other `evals/` folder than these four.
- `findings.md` of this ticket says what is still a real miss of the coordinator in these three, if anything.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/develop/src/eval-stub.ts`, and `packages/develop/src/eval-scenario.ts` or `eval-run.ts` if the scenario's shape needs it; `packages/develop/docs/commands/eval.md`; their tests.
- `packages/manage/evals/retro/`, `packages/manage/evals/audit-autopilot/`, `packages/delivery/evals/condition-before-review/`; `packages/delivery/evals/review-fail-continue/scenario.json`, its call patterns only.
- `packages/develop/test/scenarios.test.ts`.
- `test/structure.test.ts`: a line budget raise of `develop`, if it is needed.

Out:
- Every role and procedure, the other scenarios, and `evals/baseline.json`. The worker runs no real eval: the coordinator does.

## Decisions

- 2026-12-31: Source: the coordinator's reading of the first eval's saved turns, after AR0923's F2.
- 2026-12-31: Ticket approved by the owner: AR0924, three eval scenarios get a test project that agrees with itself, budget $9.87; the owner: "AR-D1030 1, AR-D1031 1" (AR-D1030)
- 2026-12-31: Line budget of `develop` 769 to 850 (831 lines by width). AR0909 raises the same number to 950: the branch merged second counts both together.
- 2027-01-01: Merge AR0924 into main once its conflict is resolved, its new review passes and CI passes; the owner: "AR-D1032 1, AR-D1033 1" (AR-D1032)
- 2027-01-01: Line budget of `develop` 1000, with AR0909's 950 and this ticket counted together (981 lines by width).
