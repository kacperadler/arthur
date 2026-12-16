# AR0790 - Plan

- Job: 2026-12-14-plan-ad2e3261
- Planned at: 439fa23a46fbdd6a1baefef003ea355292233beb

## Approach

A content ticket's review becomes part of the one review delivery already runs, turned on by the ticket's Kind - no new job kind, no new plugin, and no skill (Arthur has no skill mechanism; a role's prompt is how a job is told what to judge). The plan follows the recommended option under Not available directly for the budget.

**The shape: a section of the existing review, turned on by the ticket's Kind.** The core's ticket template gains the Kind `content` (`KINDS` in `packages/core/src/ticket-template.ts:34`, the comment list in `packages/core/templates/ticket.md:15`). When a review's ticket says `- Kind: content` under its Goal (read from the main checkout, as the reviewer judges the ticket), delivery adds one section to the reviewer's prompt: the content rubric it ships (a new `packages/delivery/roles/content-review.md`), then the project's own content rules from `<criteriaDir>/content.md` when that file exists, read exactly as `worker-criteria.ts` reads `review.md` (never through a symlink; missing or empty, the rubric alone). The same section goes into the worker's prompt on a content ticket, as delivery already gives every worker the review criteria (AR0584, `delivery.ts:60`), so posts are written to the bar, not discovered against it. Why this shape is the simplest that holds: the existing review kind already gives the PASS/FAIL verdict, the board moves, the filing as `review-N.md`, the hand-back to the worker after a FAIL, the 4-round limit, and `maxAgents` - a new `content-review` kind would duplicate all of that (records in `review-records.ts`, the hand-back state machine, the filing, the wake procedures) for no gain.

**Which tickets get it:** any ticket with `- Kind: content`. The coordinator and a project's agent set it when they create the ticket (the template's Kind line, before `arthur ticket status <id> planned`; the board already refuses `planned` on a Kind outside `KINDS`, `ticket-template.ts:47`). One line each in `packages/orchestration/roles/coordinator.md` and `project.md` says a ticket whose deliverable is posts, ads or other marketing copy takes Kind `content` - the same way entry 122 added its lines there.

**The five scores.** The rubric file fixes them: each piece (each post, ad or copy file the range adds or changes) is scored 1 to 10, whole numbers, on **copy** (does the text do its job: hook, message, call to action, audience), **writing** (grammar, spelling, flow, in the piece's language), **picture** (fits and strengthens the text; skipped only when the piece has no picture and the ticket asks for none), **clarity** (understood in one read), and **sounding human** (no machine tells: stock openers, empty superlatives, symmetrical triads, hashtag stuffing, "delve/unlock/elevate" words, the em-dash habit). The final message holds, per piece, its score table, then every problem as a quote (`file:line`, the exact words), why it costs points, and a rewrite. The reviewer never edits the branch - the review kind is read-only (the core gives edit tools to workers alone), so rewrites are suggestions in the message. The verdict stays the kind's last line: `FAIL` when any score of any piece is under 8, or when the review criteria fail the range's code; `PASS` only at 8 or more on every score of every piece.

**Where it runs:** in the same review job, so a content ticket with code gets both judged at once, and one with no code gets the content review in place of a code-only one. Today a posts-only branch never reaches a review at all: `arthur review-needed` answers `no review: ... all docs (*.md)` for an all-Markdown branch (`review-needed.ts`, `decide()`), moves the ticket to done and can auto-merge it. So `decide()` gains one rule before its `no review` answers: a content ticket's branch always answers `review: <id> is a content ticket`. A below-8 FAIL goes back to the worker through delivery's existing hand-back (`hand-back.ts`): the findings - scores, quotes, rewrites - are the instruction, the worker rewrites and ends, the next review starts by itself. Rounds before the owner: the existing limit, 4 FAILs since the last PASS (`LIMIT` in `review-records.ts:15`), then the owner's word (`arthur review <id> --round 5`), unchanged.

**Budget:** the review kind's existing budget holds - the core's `jobs.budgetUsd` ($2 in `arthur.config.example.ts:74`), `--budget` for one review. A content review runs no mutate pass over posts, so it is cheaper than a code review of the same size. The hand-run review's cost is not in this repository (see Not available directly).

**A project's own content rules** live in `<criteriaDir>/content.md` (tone, language, words to avoid, hashtag and length rules), read only on content tickets, so projects without content work see no new file and no missing-criteria warning. It is deliberately not added to the reviewer role's `criteria` list: that would warn on every code review of every project that lacks the file.

**Tickets and roadmap entry:** one roadmap entry, **132** (the next free number after shared agents' 130, 131), in a new section `## Content review`, with one order-note paragraph naming AR0790; one ticket builds it (core's Kind plus delivery's section, rule, rubric, docs and tests - half a day to a day). This ticket's worker writes only `spec/roadmap.md`, as AR0770's did; the code comes in entry 132's own ticket.

**Left alone:** the review kind, its verdicts, filing, hand-back, limit and wake procedures; `arthur merge`; the board's statuses; the channels; `marketing-meta` (its drafts and decisions are after the merge, untouched).

## Not available directly

- **The hand-run review's cost**, which the Done means names as the budget's source. It is not in this repository: not in the ticket, not in `spec/`, and the run happened in the owner's project through its agent's chat, whose folders Git ignores here (`projects/`).
  - Option 1: keep the review kind's budget, the core's `jobs.budgetUsd` ($2 in the example config), `--budget` when a ticket has many pieces - cost none, risk a long multi-post review hits the limit and is resumed or re-run.
  - Option 2: a new delivery option `review.contentBudgetUsd` - cost a new option, its table row and tests, risk an option nobody tunes.
  - Option 3: the owner reads the hand-run's cost from his project and names the number - cost one answer, risk none.
  - Recommendation: Option 1, confirmed against Option 3's number under Open questions.

## Files

This ticket's worker changes one file:

- `spec/roadmap.md`: the order-note paragraph (AR0790, after shared agents, needs entries 17, 52, 53 and 55, all merged) and the section `## Content review` with entry 132, carrying the detail above: Package core and delivery; Delivers the Kind `content`, the reviewer's and worker's content section (rubric plus `<criteriaDir>/content.md`), the `review-needed` rule, the role lines in orchestration, the doc updates; Done means with edge cases (a content ticket's all-docs branch answers `review`; a 10-line content change under the 30-line rule still answers `review`; a non-content ticket keeps today's answers; a missing or unreadable ticket file means not content; `content.md` missing, empty or a symlink, mirroring `worker-criteria.test.ts`; `planned` accepted with Kind `content` and still refused on an unknown Kind; the section present for role reviewer and worker on a content ticket, absent on a feat ticket); delivery's line budget raise (~60 lines, it sits at 2511 of 2511 in `test/structure.test.ts`) recorded in the entry's ticket Decisions.

Entry 132's own ticket then changes: `packages/core/src/ticket-template.ts` and `packages/core/templates/ticket.md` (the Kind); `packages/delivery/src/content-review.ts` (new: the Kind reader and the section builder), `delivery.ts` (the prompt provider covers reviewer and worker), `review-needed.ts` (the rule); `packages/delivery/roles/content-review.md` (new: the rubric); `packages/delivery/docs/commands/review.md` and `review-needed.md`; `packages/orchestration/roles/coordinator.md` and `project.md` (one line each); `test/structure.test.ts` (the raise); tests in `packages/delivery/test/` and the core's template tests.

## Risks

- **A posts-only branch merges with no review at all** (the docs-only `no review` rule, plus `autoMerge`): closed by the `review-needed` rule, which answers before every `no review` return; a test pins it.
- **The reviewer cannot see the picture:** the review is a detached checkout holding the image files, and the reviewer role already requires reading on disk every changed file the diff shows as binary. [INFERENCE] omp's read tool decodes raster images for the model; I found no counter-evidence in the roles or docs. If a format defeats it, the rubric says an unseen picture scores what the reviewer can verify and names what it could not open.
- **Scoring is subjective:** the rubric fixes the bar (8 on every score) and demands quotes and rewrites, so the owner audits any verdict from `review-N.md`; a wrong PASS or FAIL is corrected as today, by `--round` or the owner's word at the limit.
- **Warning noise on code projects:** avoided by building the section conditionally instead of adding `content` to the reviewer role's criteria list (a missing criteria file warns on every spawn, `roles.ts:148`).
- **Delivery's budget is exactly full (2511/2511):** the entry raises it and records the raise in its ticket's Decisions, so the structure test never hides the growth.
- **A content ticket planned before the code merges:** impossible - the board refuses `planned` on an unknown Kind, and the Kind and the review change land in one ticket.

## How to test

- **The shape, with why** - this plan's Approach; the owner's approval of this plan settles it.
- **Which tickets get it and how it is set** - entry 132's tests: `notPlanned` accepts Kind `content` and still refuses an unknown Kind; the reviewer's and worker's prompts hold the content section on a content ticket and not on a feat ticket (against the fake host, as `worker-criteria.test.ts` does); the role lines are in the orchestration diff.
- **The five scores, the scale, the 8-of-10 pass, quotes and rewrites, never editing** - the rubric file in the entry's diff states all of it; the verdict mechanics (PASS/FAIL alone, no-verdict resumed once) are the review kind's, already pinned by `packages/delivery/test/review.test.ts`; the kind stays read-only, so editing is impossible by the core's tool grant.
- **Where it runs, the hand-back, the rounds** - `review-needed.test.ts` rows: a content ticket's all-docs branch and its under-30-line branch both answer `review`; a FAIL's hand-back and the 4-FAIL limit are existing behavior, pinned by `hand-back.test.ts` and `review.test.ts`, unchanged.
- **The budget** - no new option; the Done means point is settled by this plan's Not available directly and the open question below.
- **A project's own content rules** - tests mirroring `worker-criteria.test.ts`: `content.md` present (appended), missing (rubric alone), empty (rubric alone), a symlink (warned, never read).
- **Its tickets and roadmap entry** - this ticket's worker's `spec/roadmap.md` diff; a throwaway run of `parseRoadmap` from `site/scripts/roadmap.ts` confirms 132 is unique and sits under its section, as AR0770's worker did; `npm test` once.

## Open questions

- The budget: is the review kind's existing budget (the core's `jobs.budgetUsd`, $2 in the example config) enough for the content review? The hand-run review's cost is in your project, not in this repository - if it cost more, say the number and entry 132 adds `review.contentBudgetUsd` instead (Option 2).