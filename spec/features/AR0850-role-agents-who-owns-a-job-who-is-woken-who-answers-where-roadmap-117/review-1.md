# AR0850 - Review 1

- Job: 2026-12-25-review-83e437fb
- Branch: arthur/2026-12-25-worker-7fb97695
- Commit reviewed: de8bd336f896146327a61c4cef10707c85ae8276
- Verdict: FAIL

## Final message

The code behaves as the ticket asks. What fails the branch is three lines that still describe the old routing, which the review criteria count as a FAIL. All three are text fixes.

## Findings

1. **`packages/telegram/docs/telegram.md:78`: the user doc still gives the old destination for the blocked notice.**
   - It says a project agent's topic gets "the notice of a job of its project blocked on the owner".
   - Since this branch, `blocked-notice.ts` sends that notice to the chat of the job's owner. A job owned by `shop/landing` asks in landing's topic, and one owned by the coordinator carries no topic.
   - An owner with role agents who follows this page would wait for the question in the wrong topic.
   - The branch corrected the same sentence in `coordinator.md` ("The notice of a job it owns blocked on the owner"), but not here. The ticket's Out does not name this file, and the final message and `findings.md` do not mention it.
   - Fix: "the notice of a job it owns blocked on the owner".

2. **`packages/orchestration/src/orchestration.ts:38`: the header comment still says a project agent gets "its project's job ends and plugin messages in its inbox".**
   - This is no longer true: ends and messages that name a job go to the job's owner.
   - The branch edited this same comment and added the ownership line two lines below, so the two now contradict each other.
   - `README.md`, `arthur.mmd`, `docs/orchestration.md` and `arthur.config.example.ts` were all corrected for this same phrase.

3. **`packages/orchestration/src/inbox.ts:17`: the header comment still states the old routing rule.**
   - It says a message is the coordinator's "unless it came from a project agent's chat, names that agent's project, or is told to it".
   - The handlers below now route by `ownerOf`. A `job-ended` naming `shop` goes to the coordinator when the coordinator owns the job, or to a role agent when that agent does.

## Notes

- (bug) packages/orchestration/src/owners.ts:36: earlier jobs are matched by exact `Ticket:` path, not by ticket. I ran a job from `shop/landing` on `Ticket: spec/features/SH0001-x/plan.md`, then one with no session on the same folder's `ticket.md`; the second was recorded as `agent:shop`, not `agent:shop/landing`. Core and delivery match by the ticket's folder (`FEATURE`), and `arthur review` always writes `<folder>/ticket.md`, so a worker spawned on another file of its ticket has its review wake the lead. The documented form, `ticket.md`, works.
- (minor) packages/orchestration/docs/commands/coordinator.md:107: `arthur coordinator stop` still explains its refusal with "the coordinator is who hears a job's end". This was already loose for projects with an agent, and is looser now that owners hear it.

## Checks on `de8bd336`

- **`npm run check && npm test`:** the type check gave no errors. 2459 tests: 2393 pass, 0 fail, 66 skipped (no Unix socket or systemd user manager in this sandbox). This matches the worker's claim.
- **`npm run mutate`, three calls resuming until no `not run (time)` was left:** 100 mutants, 100 caught, 0 survived; 94 not run (`--max 100`). This also matches.
- **13 mutations by hand**, against `job-owners.test.ts` and `project-routing.test.ts`: all caught, each restored. They covered:
  - which earlier job is taken, and the starter's precedence over it
  - an owner rewritten by a continue
  - the project read from the job's record
  - the three conditions of the continue refusal
  - the routing of the job end, the message and the blocked notice
  - the heir of a removed agent
  - the 24-hour limit
- **Size and budget:** `orchestration.ts` is at 214 lines and was already yellow, as the worker says. The budget of 3756 is in the ticket's Decisions.
- **Not checked:** a real `omp`, tmux session or chat, which this sandbox cannot run. I did not repeat the worker's throwaway CLI script.
- The checkout is clean: the probe test and temporary files are removed.

FAIL