# AR0726 - Review 1

- Job: 2027-01-01-review-2278f227
- Branch: arthur/2027-01-01-worker-c46444a5
- Commit reviewed: 4a145e1252713eab220d5a21ff74c5ea4c5a0c4e
- Verdict: PASS

## Final message

No finding fails the branch. The diff does what the ticket asks, and the merge with main keeps both sides of each conflict.

- **Done means 1:** `heldBudget` (`packages/orchestration/src/plans.ts:120`) raises the cap only on a Decisions line that meets all of these:
  - It is word for word the line `arthur decision answer` wrote, and it stands after the `Pre-approved by policy` line in the `ticket.md` at HEAD.
  - It belongs to a `budget` question of this ticket.
  - The question's latest answer carries the owner's message number and picks option 1.

  The `--decided` words play no part. Spawn, continue and delivery's hand-back all read the same total.
- **Done means 2 and 3:** option 2, no option, another ticket's or kind's answer, an answer without the owner's message, and a copied, edited or hand-written line all keep the cap. Each has a test. The refusal names the `arthur decision ask --kind budget --ticket <id>` command.
- **Broken decision log:** the spawn or continue is refused, naming the line. In delivery's hand-back, `step` catches the error and tells the worker's owner once (read in the code, not run).
- **Outside the Scope:** the changed line in both agent roles is covered by the ticket's Decisions of 2026-12-31. The delivery docs, comment and wake text only follow the new rule.
- **Worker's claims:** the check, test and mutate results reproduce. `test/structure.test.ts` has no diff against main, and no changed source file is yellow or red.

## Notes

- (minor) packages/orchestration/src/plans.ts:29: some natural option wordings are read as the wrong total. `Raise from the $3 cap to $6` reads as 3 and `Raise to $1,200` as 1, so the owner's yes raises nothing. An amount before the total is taken too: `Spent $8 so far, raise to $6` reads as 8. The roles, the docs and the refusal all give the form that works, `Raise to $6`.
- (minor) packages/orchestration/src/decision-writes.ts:50: outside the range, the notice for any answered `budget` question still says it `lets through --budget 0`, also for a `Raise to $6`. On a pre-approved ticket the cap still refuses 0.
- (minor) spec/roadmap.md:328: entry 96 describes the `budget` kind only as a raise of a package's line budget. It already left out `--budget 0` before this branch, and `decision.md` holds the full list.
- (minor) packages/delivery/test/hand-back.test.ts:464: the fake refusal keeps the old wording. The worker named it, and no assertion depends on it.

## Checks

All ran on `4a145e1252713eab220d5a21ff74c5ea4c5a0c4e`:

- **`npm run check`:** `tsc` printed no errors.
- **`npm test`:** 2845 tests, 2779 pass, 0 fail, 66 skipped. The skips shown are for no systemd user manager or refused Unix sockets in this sandbox.
- **`npm run mutate`:** 75 mutants, 75 caught, 0 survived. The worker's run named no survivors either.
- **Mutations by hand in `plans.ts`:** I ran `plans.test.ts` after each (baseline 24 pass, 0 fail), and all 11 were caught:
  - the kind, ticket, owner's message or picked option not checked
  - the first answer counting instead of the last
  - a line before the record counting
  - the highest raise winning instead of the last
  - a raise below the pre-approved budget winning
  - an amount after `from` not skipped
  - the limit made strict
  - a line matched by its decision id alone
- **Stale text:** I searched for the old approval wording, `preApproved`, the old refusal text and `AR0726`. No doc, role or source line still says the old words lift the cap.
- **Checkout:** restored, and `git status --short` is empty.
- **Not run:** the Goal by hand through the `arthur` CLI. The tests drive the real `arthur decision` command code and the job runner with a fake agent.

PASS