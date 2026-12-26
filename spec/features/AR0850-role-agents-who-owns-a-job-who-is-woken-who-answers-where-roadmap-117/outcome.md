# AR0850 - Outcome

- Merged: 2026-12-26, `eca20750`
- Branch: arthur/2026-12-25-worker-7fb97695
- Reviews: review-1.md FAIL, review-2.md FAIL, review-3.md FAIL, review-4.md PASS
- Cost: worker $21.58, reviews $7.19; review rounds 4

## What went in

- README.md: the orchestration line covers job ownership.
- arthur.config.example.ts: the role-agent example comment reflects job ownership.
- arthur.mmd: the diagram routes the ends of an agent's jobs to it.
- docs/plugin-api.md: documents `job` on `coordinator-message`, the fake host's `by` stamp, who delivery wakes, and what an eval's context leaves out.
- packages/core/src/testing.ts: the fake host stamps who acted, as the real host does.
- packages/core/test/testing.test.ts: tests the fake host's actor stamp.
- packages/delivery/docs/commands/merge.md: the job's owner is told about merges and CI waits.
- packages/delivery/docs/commands/review.md: the job's owner is told about reviews and hand-backs; whoever files a review commits it.
- packages/delivery/docs/delivery.md: says the job's owner is woken.
- packages/delivery/src/auto-merge.ts: the waiting message names the job's owner.
- packages/delivery/src/ci-wait.ts: CI wait messages name their job.
- packages/delivery/src/delivery.ts: comment names the job's owner.
- packages/delivery/src/hand-back.ts: hand-back messages name the worker's job.
- packages/delivery/src/merge-recovery.ts: recovery messages name their job.
- packages/delivery/src/pass-forward.ts: merge results and recovery messages name their job.
- packages/delivery/src/review-wake.ts: comment no longer says the coordinator is woken.
- packages/delivery/test/auto-merge.test.ts: expects the new waiting text and the job on messages; titles name the owner.
- packages/delivery/test/hand-back.test.ts: expects the job on hand-back messages; titles name the owner.
- packages/delivery/test/merge-outcome.test.ts: a test title names the owner.
- packages/delivery/test/merge.test.ts: a test title no longer names the coordinator.
- packages/delivery/test/pass-forward.test.ts: expects the job on merge messages; titles and labels name the owner.
- packages/delivery/test/review-setup.ts: adds a `toldJobs` helper.
- packages/develop/docs/commands/eval.md: an eval's context leaves out answered decisions too.
- packages/github/src/github.ts: comment says delivery woke the job's owner.
- packages/github/test/github.test.ts: comment says delivery woke the job's owner.
- packages/manage/docs/commands/pyramid.md: wake wording follows job ownership.
- packages/manage/docs/manage.md: wake wording follows job ownership.
- packages/orchestration/docs/commands/agent.md: covers role agents' messages and removal.
- packages/orchestration/docs/commands/coordinator.md: documents who owns a job, the stop refusal and the eval context.
- packages/orchestration/docs/commands/decision.md: a failed policy continue goes to the job's owner; the context also shows answered decisions.
- packages/orchestration/docs/commands/plan.md: a plan job's end wakes its owner, which follows the plan flow.
- packages/orchestration/docs/commands/silent.md: a removed agent's ask goes to its project's lead, else the coordinator.
- packages/orchestration/docs/orchestration.md: says the session that owns a job is woken.
- packages/orchestration/roles/coordinator.md: describes job owners in the context and routing.
- packages/orchestration/roles/project.md: rules for job ownership, continues and answered decisions.
- packages/orchestration/src/blocked-notice.ts: the blocked notice goes to the job owner's chat.
- packages/orchestration/src/context.ts: shows each job's owner, the project's agents and recently answered decisions.
- packages/orchestration/src/coordinator-commands.ts: the stop refusal says who directs the running jobs.
- packages/orchestration/src/decision-context.ts: also returns decisions answered in the last day.
- packages/orchestration/src/decision-hooks.ts: a failed policy continue names its job.
- packages/orchestration/src/inbox.ts: routes job ends and plugin messages to the job's owner.
- packages/orchestration/src/orchestration.ts: starts recording job owners.
- packages/orchestration/src/owners.ts: records each job's owner and resolves it, with earlier jobs matched by ticket folder.
- packages/orchestration/src/plans.ts: exports the ticket-folder pattern.
- packages/orchestration/src/removed-agents.ts: hands a removed agent's unanswered messages and unsent replies on.
- packages/orchestration/src/sessions.ts: comment matches the new routing.
- packages/orchestration/src/spawn-rules.ts: refuses a role agent's continue of another role agent's job.
- packages/orchestration/test/context.test.ts: covers the context's new parts and a one-project list.
- packages/orchestration/test/coordinator.test.ts: expects the new stop refusal (skipped in this job).
- packages/orchestration/test/decisions.test.ts: expects the job on policy-continue messages; titles name the job's owner.
- packages/orchestration/test/job-owners.test.ts: tests ownership, routing, refusals and context.
- packages/orchestration/test/project-agents.test.ts: asserts the full stop refusal.
- packages/orchestration/test/project-routing.test.ts: tests owner routing and removed agents' messages.
- packages/orchestration/test/silent.test.ts: a comment says whose mark `ask` writes from an unknown folder.
- packages/projects/docs/commands/init.md: wake wording follows job ownership.
- packages/telegram/docs/telegram.md: an agent's chat gets the notice for a job it owns.
- spec/features/AR0850-role-agents-who-owns-a-job-who-is-woken-who-answers-where-roadmap-117/findings.md: records F1 and F2 (vision lines) and F3 (schedule message with no project).
- test/ci-wait-wake.test.ts: its fake merge prints the current waiting text and its titles name the job's owner.
- test/structure.test.ts: `orchestration` line budget is 3756.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2448/2521 passed.

## Left open

- Deferred (client summary): F1. The vision still calls role agents planned
- Deferred (client summary): F2. The vision's blocked-job paragraph speaks of the coordinator's wake alone
- Deferred (client summary): F3. A schedule job that did not start is told to the coordinator, not the project's lead
- Deferred (client summary): F4. "wakes you with what it printed" can be untrue
