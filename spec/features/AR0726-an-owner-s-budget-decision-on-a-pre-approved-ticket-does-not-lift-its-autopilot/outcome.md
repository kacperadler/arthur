# AR0726 - Outcome

- Merged: 2027-01-01, `4fb3a0c2`
- Branch: arthur/2027-01-01-worker-c46444a5
- Reviews: review-1.md PASS
- Cost: worker $4.82, reviews $1.30; review rounds 1

## What went in

- docs/plugin-api.md: `ticket.preApproved` is described as including a raise by the owner's budget decision, and as undefined when he set no limit.
- packages/delivery/docs/commands/review.md: the hand-back gives a pre-approved ticket its pre-approved budget or the raised total, beside main's short check text.
- packages/delivery/roles/coordinator/review-failed.md: the FAIL wake names the raised total and still says which review comes next through `{next}`.
- packages/delivery/src/hand-back.ts: the comment on `resume` says the budget is the one orchestration holds; the code is main's.
- packages/delivery/test/review.test.ts: expects the wake's new budget wording, beside main's short check tests.
- packages/orchestration/docs/commands/coordinator.md: "Autopilot" explains how the owner's budget decision raises the cap, and gives the new refusal.
- packages/orchestration/docs/commands/decision.md: the `budget` kind covers raising a pre-approved ticket's budget, with the new total as option 1.
- packages/orchestration/roles/coordinator.md: a budget question for a continue names the new total in option 1.
- packages/orchestration/roles/project.md: the same line for project agents.
- packages/orchestration/src/plans.ts: reads the decision log, and lifts the cap to the total in option 1 of the owner's own recorded answer; a hand-written line no longer lifts it.
- packages/orchestration/test/plans.test.ts: tests the raise, each case that keeps the cap, how the total is read, and the budget the hand-back gets.
- spec/roadmap.md: entry 55 names the raised total (AR0726) beside main's AR0910 line.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2786/2859 passed.

## Left open

- Findings: none; no findings.md on this ticket.
