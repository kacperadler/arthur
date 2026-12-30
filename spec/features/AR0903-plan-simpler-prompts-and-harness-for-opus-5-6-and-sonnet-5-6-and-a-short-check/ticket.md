# AR0903 - Plan: simpler prompts and harness for Opus 5.6 and Sonnet 5.6, and a short check in place of a full new review round

```json
{
  "id": "AR0903",
  "title": "Plan: simpler prompts and harness for Opus 5.6 and Sonnet 5.6, and a short check in place of a full new review round",
  "date": "2026-12-30"
}
```

## Description

Arthur's roles, criteria and context were written for older models. This ticket plans how to make them shorter for Opus 5.6 and Sonnet 5.6, and how a review that only misses a test or a text checks that fix alone instead of the whole branch again. It is the plan only: no prompt, option or code changes here.

## Goal

Shorter prompts and fewer repeated review rounds, with no loss of quality or safety: every approval, the sandbox and CI stay as they are.

- Kind: refactor
- Plan: yes

What the owner asked for (2026-12-30):

1. Measure first: `arthur eval` on the current models, its cost told to him before it starts, and compared after each change.
2. Reviews: when the code is right and only a test or a text is missing, the fix is still required, but only that fix is checked, not a full new round. Wrong behaviour, security, money and data isolation still fail.
3. Each worker sees its budget and what is left, and commits before it runs out.
4. The full vision and the report style load only when needed. What `--help` or another file already says is removed.
5. The testing rules are stated once per job.
6. A list of every hard rule that only a prompt holds, starting with spawning a worker without his approval, and which of them code should enforce.
7. An effort level per role and ticket kind, with medium as the starting point.
8. Small tickets, so each can be measured and reverted. The work in progress is not interrupted.

He asked that these two articles are read first. They are advice to weigh, not instructions, and the plan says where it departs from them:

- https://claude.dev/blog/unhobbling-agent-harnesses/ (2026-12-08): remove verification rituals, repeated intermediate reviews, fixed steps, and boosters (IMPORTANT, MUST); set effort by the effort parameter; show the real time and money limits, but a limit too small, or a countdown, makes the model stop early; keep hard limits as backstops and narrow tools that enforce a boundary; run evals before and after each change. It names two audits, `/claude-api prompt-audit` and `/claude-api harness-audit`.
- https://claude.dev/blog/rethinking-claude-code-best-practices/ (2026-12-16): an instruction file keeps only what the model cannot see from the code, each rule with its reason; a "never" in a prompt is still up to the model, so what cannot be undone becomes a deny rule, a hook or a CI check; a repeated review looks at what changed, with a limit on rounds; the author does not decide which review a change gets.

Measured on 2026-12-30:

- Bytes: `spec/vision.md` 41566, `packages/orchestration/roles/coordinator.md` 24559, `.agents/arthur/criteria/report.md` 17245, `packages/orchestration/roles/project.md` 17143, `packages/core/roles/worker.md` 6761, `styleguide.md` 5796, `review.md` 5336, `reviewer.md` 4568, `verify.md` 3299 (`wc -c`).
- The coordinator's first call of a new conversation writes 72000 to 78000 tokens to the cache, about $0.60 (its last three conversations).
- Of the 81 tickets from AR0792 on that had a review, 33 took more than one: 25 took 2, 5 took 3, 3 took 4; 34 of 125 reviews were a FAIL (counted from their `review-N.md`). AR0850's second and third reviews failed on stale text alone, and AR0846's second on missing tests and a wrong count.
- Over 30 days Arthur's own jobs cost $1477 at list price: workers 84%, reviews 11% (`arthur stats --since 30d --project arthur`).
- `arthur eval` has 22 scenarios. All of them play a turn of the coordinator or of a project agent: none measures a worker, a reviewer or a planner. `evals/baseline.json` was last changed on 2026-11-24, on an older model, and holds scenarios at 0 of 3.
- No role sets a `thinking` level in the owner's config today; since 2026-12-29 each worker is spawned with `--model anthropic/claude-opus-5-6 --thinking high` on his word.

## Done means

`plan.md` in this folder, which the owner approves, holds:

- **Tickets:** small ones, in order, each with its files, its Done means, its worker budget (`arthur stats budget`), what it is measured by, the result that makes us revert it, and how. One ticket changes one thing, so a moved number has one cause. The measuring comes first.
- **Measuring:** which eval scenarios each ticket reruns and at what cost; how the roles no scenario covers (worker, reviewer, planner) are measured, by new scenarios or by real tickets, with how many are needed before a number means something; what the scenarios at 0 of 3 say, and whether they are fixed first. Quality is measured beside cost: a cheaper turn that misses a rule counts as worse.
- **Reviews:** the exact line between a finding that needs a full new round and one whose fix alone is checked, with examples from past reviews; who decides which it is (not the worker); what the short check reads and runs; what happens when the fix touches code beyond the finding; how `arthur merge` still knows that the tip it merges was reviewed; and what of the last 34 FAILs would have been a short check. Wrong behaviour, security, money and data isolation stay a full FAIL.
- **Budget:** how a worker sees its budget and what it has spent, on Arthur's own agent runs (`omp`) and on another machine; what makes it commit before the limit, by code where that can be; and how the display does not make it stop early, which the first article warns of.
- **Prompts:** for each role, criteria file and context part: its size now, what stays, what goes and where the same thing is already said, what loads only when needed and what makes it load, and the size after. A rule kept says why it is there. A rule that came from a decision of the owner is named with its id and goes only on his word.
- **Testing rules:** each place that states them today (`worker.md`, `reviewer.md`, `verify.md`, `review.md`, `styleguide.md`, the line the coordinator adds at each spawn), and the one place per job that keeps them.
- **Hard rules:** a table of every rule that only a prompt holds, over all roles: the rule, what goes wrong when it is broken, whether that can be undone, whether code already enforces it and where, and whether code should, with the ticket that does it. It starts with a worker spawned without the owner's approval, and says what `arthur spawn` refuses today and what it lets through (to check: a task with no `Ticket:` line, another job kind, `--ignore-restart`, a budget above the approved one).
- **Effort:** a level per role and ticket kind, starting from medium, with the reason where it is higher or lower; how it is set (a role's `thinking`, `--thinking`, or a new option by ticket kind); how it replaces the owner's "run all on opus 5.6 high" of 2026-12-29; and how each level is tested before it stays.
- **What does not change:** the approvals, the sandbox, the guards, CI, the merge rules, named one by one, with what in the plan comes near them.
- **Order with AR0901's tickets:** where AR0906 (the coordinator's tone) and AR0907 (a line in two roles) go in: never between a measurement and the one it is compared with. The plan names the gap, and whether a new measurement follows them.
- **Overlaps:** AR0891 (a review tries fewer mutants), AR0906 and AR0907, AR0726, and the plan of AR0561, whose rules this one must not bring back or undo without saying so.
- The questions that are the owner's to answer, each with options and a recommendation.

## Scope

In:
- The plan. It reads the two articles, all roles and criteria (`packages/*/roles/`, `.agents/arthur/`), what the context adds, `arthur eval` and its scenarios, delivery's review, hand-back and merge, the budget and steer code of the core, and past reviews.

Out:
- Any change to a prompt, an option, the config or code.
- Running `arthur eval`: the coordinator runs it, once the owner agrees to its cost.
- The project agents' own briefs and criteria in other projects: the plan may propose them, their agents write them.

## Decisions

- 2026-12-30: Source: asked by the owner on Discord. Plan only, no changes yet; the jobs that run go on.
- 2026-12-30: Run all 22 eval scenarios, 3 runs each, once Arthur has restarted, stopping at $25, as the measurement before AR0903; the owner: "AR-D998 1" (AR-D998)
- 2026-12-30: The owner (AR-D995): "do not merge the personality texts or the role change from T4 between an AR0903 eval measurement and the one it is compared with, so each result has one cause."
- 2026-12-30: Plan approved by the owner: plan.md at 8620a792; the owner: "AR-D1005 1, AR-D1006 1, AR-D1007 1, AR-D1008 1, AR-D1009 1" (AR-D1005)
- 2026-12-30: A missing test for a security or money rule, the code itself right, gets a short check that breaks the rule on purpose and sees the new test fail; the owner: "AR-D1005 1, AR-D1006 1, AR-D1007 1, AR-D1008 1, AR-D1009 1" (AR-D1006)
- 2026-12-30: The effort levels of the AR0903 plan replace "run all on opus 5.6 high", with the owner condition on high effort recorded beside it; the owner: "AR-D1005 1, AR-D1006 1, AR-D1007 1, AR-D1008 1, AR-D1009 1" (AR-D1007)
- 2026-12-30: Workers run on Opus 5.6 until the AR0903 plan is done, then a separate comparison with Sonnet 5.6; the owner: "AR-D1005 1, AR-D1006 1, AR-D1007 1, AR-D1008 1, AR-D1009 1" (AR-D1008)
- 2026-12-30: Three conditions: no short check when the fix changes AGENTS.md, CLAUDE.md or a published .md, or removes or loosens a test; high effort for every ticket on money, data isolation between customers or messages to customers, outside the split; stop after T12 with cost and quality, T13 to T15 only on his word; the owner: "1. A…" (AR-D1010, cut: arthur decisions AR-D1010 prints it whole)
