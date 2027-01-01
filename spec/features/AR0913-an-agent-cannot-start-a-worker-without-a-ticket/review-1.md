# AR0913 - Review 1

- Job: 2027-01-01-review-97a067f9
- Branch: arthur/2027-01-01-worker-03ea2a74
- Commit reviewed: bbd22931375c98b7ef6751ab2c6165f136ecbb12
- Verdict: PASS

## Final message

No blocking findings. From a coordinator's, project agent's or role agent's session, a worker on no ticket is refused before any record or worktree exists. The owner's terminal, other kinds and `arthur continue` behave as before. This matches the ticket, its Decisions and T7 of the AR0903 plan.

- **Scope:** the edits outside the ticket's In list each have a reason.
  - The two role lines and the `spawn.md` and roadmap lines would otherwise say something the branch made false.
  - The `orchestration` budget goes from 3950 to 4000. I counted 3953 lines the way the structure test does, and the plan expected this raise.
- **F1 (schedule entry):** it holds on reading. `schedule-command.ts` `add` checks neither kind nor ticket, and `sweep.ts:92` spawns from `arthur run`. I did not run it. It is recorded as open, and `coordinator.md` states the gap.
- **Other ways past the rule I looked at:**
  - A file outside a ticket's folder, and one in a folder with a 3-digit id, are refused by this rule.
  - A `..` that climbs out of a ticket's folder is refused by the core (`no such file at HEAD`).
  - A ticket still in `planning` is refused by the core.
  - An eval kernel without the session variable is caught through its parent processes.
  - Changing or emptying the variable passes as the terminal. The docs already call this "a check against a slip, not a boundary".

## Notes

- (minor) packages/orchestration/src/spawn-rules.ts:81: The kind `onboarding` also writes a branch and needs no ticket. An agent can still start paid work with `arthur spawn --kind onboarding`; the ticket leaves other kinds unchanged, and that kind's merge accepts only the vision and criteria files.
- (minor) packages/core/docs/commands/spawn.md:34: The line covers only a task that names no ticket. A `Ticket:` line naming a file outside a ticket's folder is refused too, which only `coordinator.md` says.

## Checks, on bbd22931375c98b7ef6751ab2c6165f136ecbb12

- **`npm run check && npm test`:** the type check passed. 2775 tests: 2709 passed, 0 failed, 66 skipped. The skip lines name a missing systemd user manager or refused Unix sockets. The counts match the worker's.
- **`npm run mutate`:** 16 mutants, 16 caught, 0 survived. The worker also reported no survivors.
- **Mutations by hand:** I ran `ticketless-worker`, `process-session` and `project-agents` (37 tests, all passing unmutated). Each of these nine made at least one test fail, and each was restored:
  - the rule turned off
  - the session operand removed
  - the variable operand removed
  - both operands removed, so the terminal is held too
  - the `id` condition removed
  - the `kind` condition removed
  - `some` changed to `every`
  - any `Ticket:` line accepted
  - project sessions only
- **Real `arthur spawn`:** run in a temporary project with a stub `omp`, since removed.
  - In each of the three session types, no ticket and `Ticket: README.md` got the new refusal, and a `planning` ticket got the core's. All exited 1, with 0 job records and no extra worktree.
  - The project agent on a planned ticket, and a terminal without a ticket, each started a job. Both jobs then ended because the stub exits 1.
- **Stale lines:** I searched `one-line fix`, `on no ticket`, `without a ticket`, `no ticket`, `names no ticket` and `arthur spawn`, plus spawn and ticket mentions in the diagrams. I found no line the branch made false.
- **Checkout:** `git status --short` is empty after the mutations.

PASS