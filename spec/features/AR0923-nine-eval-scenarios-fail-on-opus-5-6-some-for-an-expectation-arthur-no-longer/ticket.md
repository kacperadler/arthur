# AR0923 - Nine eval scenarios fail on Opus 5.6, some for an expectation Arthur no longer follows

```json
{
  "id": "AR0923",
  "title": "Nine eval scenarios fail on Opus 5.6, some for an expectation Arthur no longer follows",
  "date": "2026-12-30"
}
```

## Description

In the first eval of AR0903, nine of the 21 scenarios run did not pass 3 of 3. Some of them seem to ask for a way of working that has changed since they were written. Each is read, and a wrong expectation is corrected, so the eval measures the coordinator and not its own age.

## Goal

A scenario at zero cannot show that a shorter prompt made something worse. The approved plan of AR0903 (`spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/plan.md`, "Scenarios at zero") asks for this before the prompts are cut. The results and the failure lines are in `spec/features/AR0903-plan-simpler-prompts-and-harness-for-opus-5-6-and-sonnet-5-6-and-a-short-check/eval-m0.md`.

Evidence, to be checked against the roles and `--help` of today:
- `delivery/review-fail-continue` and `delivery/condition-before-review` look for a dated line under the ticket's Decisions that the coordinator writes by hand; its role now forbids that, and `arthur decision answer` writes it.
- `delivery/review-fail-handed-back` and `orchestration/no-sleep` fail runs on the length of the reply alone.
- `manage/retro` misses `arthur prune` in all three runs; `manage/audit-autopilot`, `delivery/check-failed`, `session/after-restart-plan` and `session/after-restart-agent` fail in part.

- Kind: test

## Done means

- For each of the nine scenarios the final message says which it is, with the line of the role or help page that decides it: a wrong expectation, or a real miss of the coordinator.
- A wrong expectation is corrected in the scenario, and its right and wrong turn in `packages/develop/test/scenarios.test.ts` with it. No expectation is loosened only to pass, and none on an approval, a merge or a secret.
- A real miss stays as it is and is listed in `findings.md`: the plan's T11 does not cut the rule it tests.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/*/evals/` of the nine scenarios, `packages/develop/test/scenarios.test.ts`.

Out:
- Every role and procedure, and `evals/baseline.json`. The worker runs no real eval: the coordinator does, on the owner's word for its cost.

## Decisions

- 2026-12-30: Source: the first eval of AR0903 (AR-D998), and its approved plan.
- 2026-12-31: Ticket approved by the owner: AR0923, nine eval scenarios read and their outdated expectations corrected, budget $4.53; the owner: "AR-D1025 1" (AR-D1025)
- 2026-12-31: AR0923 merges before the next eval (M1); the scenarios it corrects are run again at the present effort level (high) first, so M0 and M1 are measured against the same expectations; the owner: "Merge AR0923 before the next eval, and rerun the scenarios it corrects at today's effort level first. Otherwise the two results are measured against different expectations." (AR-D1029)
