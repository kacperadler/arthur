# AR0927 - Review 1

- Job: 2027-01-01-review-a70895ec
- Branch: arthur/2027-01-01-worker-a01e4d55
- Commit reviewed: 43381e76a237b5d249a633adebf8552f1aafcddd
- Verdict: PASS

## Final message

No finding blocks the merge. The diff meets every Done means point of the ticket and contradicts none of its Decisions.

- **Refusal:** `packages/schedule/src/schedule-command.ts:117` refuses before `changeEntries` runs. It covers kind `worker`, named or left out, and asks `actor` across all providers.
- **Ticket reading:** `onTicket` (line 130) accepts the same paths as the core's `taskTickets` with `FEATURE` (`packages/core/src/board-jobs.ts:7,9`). The core also strips closing punctuation, but that cannot change the match, which ends at a `/`.
- **Other inputs tried or read:**
  - A kind with other case or spaces is an unknown kind at the spawn.
  - A ticket path that does not exist, or a ticket that is not approved, is refused by the core when the entry starts.
  - A T3 Code process is already refused as inside a job.
- **Bypasses found:** only the two the worker filed, F1 and F2. I reproduced both through the CLI. Both lie outside the Done means: the ticket names `actor` as the source, and it does not ask for a project check.
- **Files beyond the Scope:** `docs/plugin-api.md` and `spec/roadmap.md`. The final message gives the reason, and both lines are correct.
- **Budget:** the raise of `schedule` to 700 is in main's Decisions. `src/` counts 656 by width, as claimed.

## Notes

- (minor) packages/schedule/src/schedule-command.ts:130: The ticket pattern is one more copy of the core's. `@arthur/core` exports neither `taskTickets` nor `FEATURE`, so a change of the core's form must be repeated here by hand; the comment names `board-jobs.ts`.
- (minor) packages/schedule/src/schedule-command.ts:118: The refusal does not name the files it rejected. Orchestration's refusal of a spawn lists the paths the task names; this one only says none lies in a ticket's folder.

## Checks

All on `43381e76a237b5d249a633adebf8552f1aafcddd`:

- **`npm run check && npm test`:** `tsc` gave no errors. 2795 tests, 2729 pass, 0 fail, 66 skipped; the skip lines name no systemd user manager or no Unix sockets in this sandbox. No file of `schedule` is listed yellow.
- **`npm run mutate`:** 20 mutants, 20 caught, 0 survived.
- **Mutations by hand:** 11 on lines 117 and 130, run against `packages/schedule/test/ticketless-worker.test.ts`, each made at least one test fail. They were:
  - kind left out not checked, and kind named not checked
  - the ticket condition removed, and the actor condition removed
  - only the first `actor` answer read
  - the refusal disabled
  - a 3-digit id accepted
  - no anchor before `spec`, no folder slash, and no word boundary
  - every path required to be a ticket

  Each was restored.
- **Real CLI:** run in a temporary folder with `projects`, `orchestration` and `schedule` loaded, since removed.
  - The coordinator, a project agent and a role agent each got exit 1 with the documented message, kind named and left out, and no schedule file was made.
  - An agent's entry with a ticket, the coordinator's entry of kind `audit`, and the terminal's worker without a ticket got exit 0.
  - F1 (a removed agent's session) and F2 (`--project blog` from `shop`'s agent) both went through, as the findings say.
- **Stale lines:** I searched `AR0913`, `AR0927`, `schedule add`, `without a ticket`, `schedule entry` and `` `actor` `` outside `spec/features`. No line still says what the branch changed.
- **Merge:** `git merge-tree` of `00e53fac` and the tip reports no conflict.
- **Checkout:** `git status --short` is empty and HEAD is the reviewed commit.

PASS