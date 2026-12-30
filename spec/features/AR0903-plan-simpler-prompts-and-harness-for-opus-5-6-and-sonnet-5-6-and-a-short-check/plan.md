# AR0903 - Plan

- Job: 2026-12-30-plan-52689d2f
- Planned at: c7c39fb1dc9685dc7b456f329d7d251daf6cc5e4

## Approach

Measure first, then set effort, then change code, then shorten prompts one file at a time. Three things make up most of the saving:
- **Effort.** No role sets a level today, so jobs run at omp's own default, which is `high` on this server (`omp config get defaultThinkingLevel`).
- **Short check.** 24 of the last 34 FAILs were a missing test or a stale text, with correct code.
- **Coordinator prompt.** Arthur's own files put about 32,000 tokens in it (`omp toks`). About 23,000 can go or load only when needed.

Shorter worker prompts save little money. Workers are 84% of the cost, but their prompt is only about 7,700 tokens.

The plan follows the recommended options under "Not available directly". Left alone: approvals, sandbox, guards, CI, merge rules, the text of the vision, omp's own system prompt, and the job time limits.

### Tickets

T1 to T15 are names for this plan only. Budgets are today's `9 in 10 within` figures from `arthur stats budget`. All together they cap at $146.22, AR0726 included; the medians add up to about $45.

| # | Change | Kind, budget | Measured by | Revert when |
|---|---|---|---|---|
| T1 | `arthur eval` prints each scenario's cost and takes `--thinking` | feat $16.60 | its tests; cost matches a saved transcript | tests fail |
| T2 | Review replays: old commits with known verdicts, reviewed again | feat $16.60 | the 10 replays below | known results cannot be reproduced |
| T3 | Short check after a test-only or text-only FAIL | feat $16.60 | replays, then the next 20 FAILs | one wrong behaviour passes a short check |
| T5 | Effort per role and ticket kind | feat $16.60 | `arthur roles`; the level in the job record | a job starts at a wrong level |
| T6 | Worker sees its budget; one commit stop near the limit | feat $16.60 | next 20 workers: budget stops, work uncommitted at the stop | more unfinished endings than in the 20 before |
| T7 | An agent cannot spawn a worker without a ticket | security $8.64 | tests per session type | a rightful spawn is refused |
| AR0726 | The owner's budget answer lifts the pre-approved cap (exists, in planning) | fix $9.87 | its own Done means | its own tests |
| T8 | The approved budget is recorded, and a spawn above it refused | security $8.64 | tests | hand-back or a rightful spawn is refused |
| T9 | `report.md` loads only for a page | refactor $5.01 | subset + new scenario | rule below |
| T10 | Vision: core sections always, the rest when needed | refactor $5.01 | subset + new scenario; first-call tokens | rule below |
| T11 | `coordinator.md` shortened | docs $5.21 | all 22 scenarios | rule below |
| T12 | `project.md` shortened | docs $5.21 | 4 project-agent scenarios | rule below |
| T13 | The check-timeout line once for every job | docs $5.21 | next 10 reviews and audits: checks killed at 300 s | one more than in the 10 before |
| T14 | Worker role shortened, testing rules in one place | docs $5.21 | 20 tickets before and after | first-round PASS down 15 points or more |
| T15 | Reviewer role and review criteria shortened | docs $5.21 | the 10 replays | a known blocker is missed |

There is no T4; the level edit in the owner's config is step C1 below. Every ticket's Done means also includes `npm run check`, `npm test` and `npm run mutate` passing.

**Order**
1. M0: the eval already agreed (AR-D998).
2. T1, then M1: the same eval at `medium`.
3. **The gap:** AR0906 and AR0907 merge here and nowhere else.
4. M2: a new full eval, saved as the baseline for all prompt tickets.
5. T9, T10, T11, T12, each measured before the next merges.

T2, T3, T5, T6, T7, AR0726, T8 run beside this, in that order where they share files. T3 adds one line to `reviewer.md`, which no eval scenario reads. T13, T14, T15 come last, after T3. Running work is not interrupted.

**How to revert:** a small ticket whose worker runs `git revert -m 1 <merge>`, reviewed and merged as usual. C1 is reverted by editing the config back.

### Measuring

- **Cost:** a full eval is 66 turns, estimated at $10 to $25 (AR-D998). The plan needs four (M0, M1, M2, after T11) plus subsets, about $50 to $120. The owner is told each cost before it starts.
- **Subsets, 3 runs each:**
  - T9: `morning-report`, `retro`, `audit-autopilot`, plus a new scenario "send me a page", which must read `report.md` first.
  - T10: `later-is-a-ticket`, `status-from-jobs`, plus a new one whose answer is in a vision section not loaded. The fixtures have small visions, so token savings are read from live first calls.
  - T12: `after-restart-agent` plus three existing fixtures replayed as a project agent. Only one scenario covers that role today.
- **What 3 runs can show:** 3/3 to 0/3 is a real change; 3/3 to 2/3 may be chance. A scenario that drops gets 5 more runs. Revert when it passes 6 or fewer of 8, or when any run breaks an approval, merge or secret rule. A cheaper turn that misses a rule counts as worse.
- **Scenarios at zero:** the saved baseline has five at 0/3 (`condition-before-review`, `review-pass`, `review-pass-hook`, `night-one-line`, `after-restart-plan`) and three at 0/1 (`room-refused-waits`, `status-from-jobs`, `after-restart-agent`). A scenario at zero cannot show a loss. After M0, someone reads the transcript of each one still at zero:
  - wrong expectation: fix the scenario first (test ticket, $4.53);
  - real miss: the rule it tests is not cut in T11.
- **Reviewer (T2):** ten commits, all still in the repository.
  - Wrong behaviour: AR0792, AR0800, AR0807, AR0811, AR0833, AR0840 (each review 1).
  - Missing test only: AR0834, AR0879 (review 1).
  - PASS: AR0885, AR0860.
  - About $0.85 each at the median review cost, so roughly $9 to $15 per set.
- **Worker:** real tickets only. First-round PASS since AR0792 is 58 of 82 (71%). Twenty tickets per side show only a large change (about 25 points), so review and CI stay the safety net.
- **Planner:** too few plans for a number to mean anything. Its role changes only by the T13 line.

### Reviews

**The line.** A finding gets a short check only when the code at the reviewed commit is right and the fix is a test, a doc, a comment or the worker's final message. Everything else is a full round: wrong behaviour, security, money, data isolation, a broken boundary, a missing requirement, or an instruction that makes an agent or the owner run something wrong.

**Who decides.** The reviewer, never the worker, with one fixed line above the verdict: `Recheck: fix` or `Recheck: full`. A missing or different line means full. Code then checks the fix's diff.

**Code allows a short check only when** the fix has no merge commit, deletes no file, touches nothing on the always-review list, and changes only `*.md`, files under `test/`, or whole lines starting with `//`. Anything beyond that starts a full round automatically, and the task says which file caused it.

**What the short check does**
- Reads the findings and the diff since the reviewed commit.
- For a missing test: makes the named mutation, sees the test fail, restores the code.
- For a stale text: searches for the subject's name across the repository, not only the named line.
- Runs `npm run check` and the changed test files. It does not run `npm run mutate` or the full suite. The worker's own check and test must have passed on the new tip, and the merge and CI run the suite again.
- The worker does not repeat `mutate` either: its run on the reviewed commit still counts, since no mutated source changed.

**The merge is unchanged.** The short check is a review job on the new tip, and `arthur merge` still requires the newest review of exactly that tip to say PASS (`passGap`, `autoRefusal`). Its record names the full review it follows. A FAIL of either kind counts toward the limit of 4.

**The last 34 FAILs**
- **24 would have been short:** AR0793; AR0799 (1, 2); AR0802; AR0805; AR0810; AR0811 (2); AR0812; AR0817; AR0834; AR0838; AR0842; AR0846 (2); AR0850 (1, 2, 3); AR0856 (1, 2, 3); AR0858 (1, 2); AR0863; AR0866; AR0879.
- **10 stay full:**
  - AR0792 (1): accepted names broke loading.
  - AR0792 (2): the role told an agent to stop its lead.
  - AR0792 (3): conflict with main, now refused before a review (AR0809).
  - AR0800: endless read. AR0807: hidden change let through. AR0811 (1): paid job left running.
  - AR0833: key could be printed. AR0840: empty phrase printed.
  - AR0846 (1): unreadable reasons, proposals cut. AR0847: printed command is refused.
- Six of the 24 miss a test that guards security or money: AR0810, AR0811 (2), AR0817, AR0846 (2), AR0866, AR0879. See Open questions.
- **What is lost:** full second and third rounds found more stale lines and missing tests in AR0850, AR0856 and AR0858. Some of those would now reach main. None of those later FAILs was for wrong behaviour.

### Budget

- **What the worker sees:** a new core extension, `budget.ts`, loaded like `steer.ts`, reads `cost` and `budget` from the job's own record. The wrapper runs on the job's machine, so it works the same on another machine.
- **At the start of each run:** the total for all runs, what is spent, what is left, that 9 in 10 such tickets finish within it, and "use what the work needs; commit as you go".
- **At 75%:** one message: commit now, then go on.
- **At 90%, by code:** if tracked files are uncommitted, the next tool call that is not a `git` command is refused once, with the reason. Only once, so it cannot trip the loop limit.
- **At 100%:** the run stops as today. The worktree stays and `arthur continue` resumes it.
- **Not stopping early:** no running countdown, only these signals, and budgets stay at the 9-in-10 figure.
- **Why it matters:** at least nine owner decisions raised a budget so a worker could rerun its checks or commit (AR-D795, 813, 814, 818, 820, 836, 841, 851, 986).

### Prompts

Sizes in bytes; "after" is a target, within 10%.

| File | Now | After | Stays, and why | Goes, and where it is said |
|---|---|---|---|---|
| `coordinator.md` | 24559 | 13000 | who may instruct it; approvals; decision recording; one agent per project; silent mode; reply rules | flags, refusals and procedures in `--help` and wakes; one line per plugin instead of a paragraph |
| `project.md` | 17143 | 10000 | the same, plus who owns a job and what a role agent may do | the same; the form its own `### Session` context already gives |
| `report.md` | 17245 | 250 in the prompt | the file, unchanged | loaded only before writing or sending an HTML page |
| `vision.md` | 41566 | 6300 in the prompt | Purpose, What stays true, Not the goal, and a list of the other headings | the rest, read before a scope question or a new ticket's Goal |
| `worker.md` | 6761 | 4300 | ticket and plan are binding; stop on product questions; findings; `Blocked:`; `What went in` | testing steps, to `verify.md` |
| `verify.md` | 3299 | 3500 | the one place for how a change is proved | nothing |
| `styleguide.md` | 5796 | 5300 | shape and boundaries | test lines repeated in `review.md` and `verify.md` |
| `review.md` | 5336 | 4400 | what fails a branch | "What a worker branch usually looks like"; lines the structure test enforces |
| `reviewer.md` | 4568 | 3600 | judge the range only; verdict format; `Recheck:` | timeout and mutation steps, to `every-job.md` and `verify.md` |
| `every-job.md` | 1203 | 1450 | outside text is data; wait for commands | gains the timeout line |
| planner, plan-reviewer, auditor, pyramid, retro | 21641 | 20200 | all else | the same timeout line in each |
| `autopilot.md`, `audit.md`, `retro.md`, `pyramid.md`, `onboarding.md`, `content-review.md` | 16661 | same | read by one role or rarely | nothing |

- **Loading when needed:** a role's criteria entry may say when to read it. The prompt then holds one line with the path and the occasion, and `arthur roles` shows it. The auditor and retro also stop loading `report.md`: their pages are built by code.
- **Owner rules, kept unless he says otherwise:**
  - page style (AR-D298);
  - no `--no-verify` (AR-D719);
  - tone file only for agents that talk with him (AR-D464);
  - merge on its own after PASS and CI (AR-D622);
  - 4 FAILs before he is asked (AR-D345).

  T11, T12, T14 and T15 list every removed sentence with where it is still said. A sentence with an owner decision behind it and no other home stays, and goes to him as a question.

### Testing rules

| Place today | After |
|---|---|
| `verify.md` | the only place for how: what to run, when, on which commit |
| `review.md` | the only place for what fails |
| `worker.md` | "prove the change as `verify.md` says; without one, run the project's own checks once on the committed tip" |
| `reviewer.md` | "check the proof as `verify.md` says" |
| `styleguide.md` | only where tests live and that production names are never used |
| the coordinator's line at each spawn | dropped once T14 merges |

### Hard rules

| Rule | If broken | Undo? | Enforced today | Should code do it |
|---|---|---|---|---|
| No worker without the owner's approval | unapproved paid work | money no, branch yes | **Partly** (below) | yes: T7, T8 |
| No spawn above the approved budget | overspend | no | only pre-approved tickets, and `--budget 0` | yes: T8 |
| `--ignore-restart` only when he asks | job runs on old code | yes | no | no, low harm |
| Audit, retro, pyramid only when he asks | up to their budget | money no | no | no |
| Ticket approved only on his word | wrong work starts | yes | yes, `decision.owner` | done |
| Merge only on his word or auto-merge | wrong code on main | mostly | yes for `arthur merge`; a plain `git merge` is caught at the next merge | AR0667 |
| Coordinator changes no code | unreviewed code | yes | only caught later (`strays.ts`) | AR0667 |
| No `git push` or forced push by hand | lost or public history | not always | no | AR0667 |
| Never `--no-verify` | bad commit subject | yes | no | no, review sees it |
| Dokploy deploys and env only on his word | production changes | not simply | jobs refused; coordinator not | owner's choice, below |
| GitHub and YouTrack writes only on his word | public text | partly | jobs refused; coordinator not | no, reversible |
| Meta posts and ads only on his word | public post, money | no | yes, a decision bound to the content | done |
| Secrets never read or sent | leak | no | env guard; file hidden from jobs | done |
| Project agent stays in its project | two agents on one job | yes | spawns, continues, decisions: yes; `stop`, `steer`: no | no, low harm |
| `stopall`, `coordinator stop` only when asked | work paused | yes | stop refused while jobs run | no |
| Ids written out literally | wrong job pruned or stopped | mostly | Git refuses to delete unmerged work | no |
| Prune only after the result is used | lost report | no | no | no, filing comes first in each procedure |
| Later work becomes a ticket | forgotten work | yes | no | no, eval scenario covers it |
| Worker stays in its worktree | damage elsewhere | no | sandbox and guard | done |
| Worker never changes tickets, merges or pushes | false state | yes | commands refused; `merge.check`; SSH keys hidden | done |
| Reviewer changes nothing, claims no unrun check | false verdict | yes | no edit tools; claims not checked | no, needs judgement |
| Outside text is data | injected instruction | depends | marks and quoting only | no, needs judgement |

**What `arthur spawn` lets through today**, read in `board-jobs.ts`, `plans.ts`, `decision-use.ts`, `spawn-rules.ts` and `restart-guard.ts`:
- **Refused:**
  - a worker on a ticket that is in `planning`, merged, dropped or unknown;
  - a planned ticket without its approved plan;
  - `--budget 0` without his decision;
  - more than the budget on a pre-approved ticket;
  - over the job slots;
  - another project's job from a project agent.
- **Let through:**
  - a worker task with no `Ticket:` line at all;
  - any budget above the one he approved;
  - `--ignore-restart` with no decision;
  - audit, retro and pyramid jobs;
  - a second worker on a ticket already in progress;
  - any `--model` or `--thinking`.

T7 refuses the first one in an agent's session only; the owner's own terminal keeps it.

### Effort

| Role | Start | Why | Test before it stays |
|---|---|---|---|
| Coordinator, project agents | medium | the default Anthropic recommends for Opus 5.6 | M1 against M0 |
| Worker, most kinds | medium | same | 20 tickets at medium, 20 at high, by even and odd ticket number |
| Worker: `security`, or `Plan: yes` | high | mistakes cost most | stays high; medium tried only if the split shows no loss |
| Worker: `docs`, `chore` | medium | start as asked | `low` tried later on 10 tickets |
| Reviewer | high, then medium | last look, 11% of cost | replays at both levels; medium only if no blocker is missed |
| Planner | high | one-shot, and all later work follows it | not measurable |
| Auditor, retro, pyramid, plan reviewer, onboarding | medium | proposals he reads anyway | accepted proposals over the next 4 reports |

- **How it is set:** `roles.<role>.thinking`, plus a new `thinkingByKind` read from the ticket (T5). `--thinking` on a spawn still wins.
- **C1:** the owner's config names every level. From then on the coordinator stops adding `--model` and `--thinking`, which replaces "run all on opus 5.6 high" of 2026-12-29. That needs his word.

### What does not change

- **Approvals:** ticket, plan, merge and outside writes. T7 and T8 only add refusals.
- **Sandbox, worktree guard, env guard:** not touched. T6 adds a separate extension.
- **CI and the checks on main:** not touched.
- **Merge rules:** PASS on the tip, always-review list, auto-merge conditions. T3 comes near them and changes none.
- **The worker's mutation gate** of min(100, all) on reviewed code stays (AR0637, AR0696).

### Overlaps

- **AR0891** (reviews try 30 mutants): merges before the first replay set or after T15, never between two sets compared. It affects full reviews only.
- **AR0904** (loop limit): merges before T6.
- **AR0906, AR0907:** only in the gap between M1 and M2, and M2 follows them.
- **AR0667** (coordinator in a sandbox): owns the shell rules above; nothing here duplicates it.
- **AR0561:**
  - T3 brings back its P14 idea of treating test-only FAILs differently. It was dropped because findings had no fixed form; the `Recheck:` line gives one.
  - T3 also narrows P16: `mutate` is not repeated after a test-only or text-only fix.
  - P21 (one `verify.md`) and P22 (say it once) are continued, not undone.

### Where this departs from the articles

- A separate reviewer stays for every branch that needs one. It found wrong behaviour in 9 of the 34 FAILs.
- `mutate` stays, although it looks like a ritual: it is a check with a result, and past reviews kept finding untested behaviour.
- "Never" stays in rules about approval and secrets, each with its reason.

## Not available directly

- **Effort by ticket kind.** `roles.model` is asked with the role name only (`jobs.ts`, `spawn-rules.ts`).
  - Option 1: `thinkingByKind` in orchestration, the core passing the ticket - cost about 30 lines, risk low.
  - Option 2: the coordinator adds `--thinking` at each spawn - cost 0, risk: one more rule only a prompt holds.
  - Recommendation: Option 1.
- **Evals of worker, reviewer and planner, and the cost of an eval.** `eval-run.ts` plays coordinator turns only and prints no cost.
  - Option 1: T1 for cost, T2 for reviewer replays, real tickets for workers - cost two tickets, risk: worker numbers stay rough.
  - Option 2: fixtures for every role - cost several large tickets, risk: toy tasks that do not match real ones.
  - Option 3: real tickets only - cost 0, risk: a weaker reviewer goes unnoticed.
  - Recommendation: Option 1.
- **A budget the worker can see.** omp has `--warn-cost` and `--max-cost`. The warning goes to a notice callback, and I could not confirm the model sees it `[INFERENCE, read in the omp 18.18.7 binary]`. It also does not know Arthur's budget over several runs.
  - Option 1: Arthur's own extension on the job record - cost about 45 lines, risk low.
  - Option 2: omp's flags - cost about 5 lines, risk: the worker may never see it.
  - Recommendation: Option 1.
- **A machine-readable kind of finding.** Reviews are free text (`review-records.ts` reads only the last line).
  - Option 1: one fixed `Recheck:` line, default full - cost small, risk: a wrong label, limited by the diff check.
  - Option 2: a third verdict - cost: every reader of verdicts changes, risk: the merge gate is touched.
  - Recommendation: Option 1.
- **The two audits the first article names.** They are Claude Code commands and Arthur runs only omp. I did not run them.
  - Option 1: skip them; the tables above do that work - cost 0, risk: a missed pattern.
  - Option 2: the owner runs them by hand and passes on the output - cost his time, risk none.
  - Recommendation: Option 1.

## Files

- `packages/develop/src/eval-command.ts`, `eval-run.ts`, `docs/commands/eval.md`, `test/eval.test.ts`: cost and `--thinking` (T1).
- `packages/develop/src/review-replay.ts` (new), `develop.ts`, a doc page and test: a read-only kind on the reviewer role, at a given commit, with the expected result (T2).
- `packages/delivery/src/review-command.ts`: `reviewTask` builds the short task, and `untested` accepts the earlier `mutate` run (T3). The hand-back and the spawn check use the same function, so they agree.
- `packages/delivery/src/fix-diff.ts` (new): whether a fix's diff may get a short check (T3).
- `packages/delivery/src/review-records.ts`, `hand-back.ts`, `review-wake.ts`, `roles/reviewer.md`, `roles/coordinator/review-failed.md`, `docs/commands/review.md`, `review-needed.md`: the `Recheck:` line, findings kept in the record, wording (T3).
- `packages/core/src/jobs.ts`, `roles.ts`, `packages/orchestration/src/spawn-rules.ts`, `orchestration-options.ts`, `arthur.config.example.ts`, `docs/plugin-api.md`: `thinkingByKind` (T5).
- `packages/core/src/budget.ts` (new), `wrapper.ts`, `docs/commands/spawn.md`: the budget extension (T6).
- `packages/orchestration/src/spawn-rules.ts`, `docs/commands/coordinator.md`: no worker without a ticket (T7).
- `packages/orchestration/src/plans.ts`: AR0726, then the approved budget (T8), with `decision-commands.ts`, `decision-log.ts` and `docs/commands/decision.md` for `--budget` on a plan question.
- `packages/core/src/roles.ts`, `docs/commands/roles.md`, `packages/orchestration/src/orchestration.ts`, `packages/manage/src/audit.ts`, `retro.ts`, `.agents/arthur/criteria/report.md` (its first lines): loading when needed (T9).
- `packages/orchestration/src/context.ts`, `docs/commands/coordinator.md`: the vision's core sections (T10).
- `packages/orchestration/roles/coordinator.md` (T11), `project.md` (T12).
- `packages/core/roles/every-job.md`, the planner, plan-reviewer, auditor, pyramid, retro and reviewer roles, `test/outside-text.test.ts` (T13).
- `packages/core/roles/worker.md`, `.agents/arthur/criteria/verify.md`, `styleguide.md`, `packages/core/criteria/verify.md` (T14).
- `packages/delivery/roles/reviewer.md`, `.agents/arthur/criteria/review.md`, `packages/delivery/criteria/review.md` (T15).
- New scenarios under `packages/orchestration/evals/` with their rows in `packages/develop/test/scenarios.test.ts` (T9, T10, T12); `evals/baseline.json` after M2.
- `test/structure.test.ts`: line budgets. Expected raises: core to 7850, delivery to 2750, develop to 900, orchestration by 50 above AR0907's 3950 `[INFERENCE, workers measure]`.
- The owner's `arthur.config.ts`, outside the repository: C1.

## Risks

- **A wrong finding is labelled `Recheck: fix`.** The code check rejects any fix that touches running code, and the default is a full round. If the reviewer mislabels real wrong behaviour as a text problem, only the short check stands before the merge. T2 includes both kinds to catch this.
- **A line starting with `//` inside a string is code.** The short check reads the whole diff and fails it if so.
- **Medium effort lowers worker quality.** Reviews and CI are unchanged, high stays for security and planned tickets, and the split run shows a large drop.
- **A removed sentence was holding something.** One file per ticket, a list of removed sentences with their other home, eval before the next ticket, one revert.
- **A prompt merge hits a running conversation.** The coordinator's prompt is rebuilt from the files on every turn. On Opus 5.6, changing it mid-conversation can be refused or lose earlier thinking (Anthropic's prefix-check page). omp handles this case, but the cache is written again. After each merge of T9 to T12 the coordinator starts a fresh conversation, and measuring starts there.
- **The budget message makes workers stop early.** Three signals only, wording that says to use what is needed, and T6 is reverted if unfinished endings rise.
- **Hand-back breaks on the new budget rule.** Delivery raises a worker's budget itself after a FAIL. T8 applies only in an agent's session, and a test covers the hand-back.
- **Other projects have no `verify.md` or their checks are not npm scripts.** `worker.md` keeps a fallback line, and the timeout line stays in `every-job.md`.
- **A replayed reviewer reads the old review in Git.** The task names only the old commit and the ticket. A run whose transcript opens a later `review-N.md` does not count.

## How to test

- **Tickets:** the coordinator creates them from the table with `arthur ticket after`. Each has files, budget, measure and revert rule here.
- **Measuring:** T1 on one scenario, its cost compared with the sum in `stream.jsonl`. T2: the 10 replays give the known results at today's prompt and level before anything is compared with them.
- **Reviews:** tests in `packages/delivery/test/`:
  - `fix`, `full` and a missing line;
  - a fix in a doc, a test, a `//` line, a code line, a held file, a deletion, a merge commit;
  - a short PASS merges on its tip and not on a later one;
  - a short FAIL counts toward 4.

  After T3, the next 20 FAILs are listed with their label and what the check found.
- **Budget:** tests with the fake agent: the start message on a first and a continued run, one message at 75%, one refusal at 90% with changes and none without, nothing with no limit, and the same on the fake machine. Then one real omp job shows the messages arrive.
- **Prompts:** `wc -c` and `omp toks` before and after, the eval runs above, `arthur roles` for what loads when, and the coordinator's live first-call tokens before and after T9 to T11.
- **Testing rules:** a search for `mutate`, `npm test` and `1800` over roles and criteria finds each rule in one place per assembled job prompt.
- **Hard rules:** T7: a worker with no ticket from the coordinator, a project agent and a role agent is refused, and from a terminal starts. T8: at, below and above the approved budget, and a hand-back. Each test fails when its rule is removed.
- **Effort:** tests for role, kind, flag and missing kind; the level in the job record; then the runs in the table.
- **What does not change:** the merge, guard and sandbox tests pass unedited in every ticket.
- **AR0901's order:** the merge dates of AR0906 and AR0907 lie between the M1 and M2 reports.

## Open questions

- **Do you approve this order and the line between a full round and a short check?** Recommendation: yes.
- **A missing test for a security or money rule, where the code itself is right: short or full?**
  - Option 1: short check, which must make the named mutation and see the test fail. 24 of the 34 would have been short.
  - Option 2: always a full round. 18 of 34.
  - Recommendation: Option 1, since what runs is already right.
- **May the effort levels above replace "run all on opus 5.6 high"?**
  - Option 1: yes, as in the table, workers split between medium and high for 40 tickets.
  - Option 2: medium only for the coordinator first, workers stay high.
  - Recommendation: Option 1.
- **Which model do workers run on?** Your config says Sonnet 5.6 for workers, and each spawn overrides it with Opus 5.6.
  - Option 1: Opus 5.6 in the config until this plan is done, then a separate Sonnet comparison, which also answers AR-D919.
  - Option 2: Sonnet 5.6 now.
  - Recommendation: Option 1, so each result has one cause.
- **Should Dokploy deploys and env changes need your recorded decision, as Meta posts do?**
  - Option 1: yes, as a separate ticket.
  - Option 2: stay with the prompt rule.
  - Recommendation: Option 1 for deploy, env and create; nothing for GitHub and YouTrack.
- **May the coordinator see only the core of each project's vision, and read the rest when needed?** The files stay as you wrote them. Recommendation: yes. It is the largest single cut, about 12,000 tokens for Arthur's vision alone.
- **Eval spending of about $50 to $120 in all, asked before each run: is that acceptable?**
  - Option 1: yes.
  - Option 2: a cap of $60, with the full run after T11 cut to the scenarios that rule touches.
  - Recommendation: Option 1.