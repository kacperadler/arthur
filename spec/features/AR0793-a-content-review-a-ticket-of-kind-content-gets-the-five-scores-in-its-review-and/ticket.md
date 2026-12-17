# AR0793 - A content review: a ticket of Kind content gets the five scores in its review and its worker (roadmap 132)

```json
{
  "id": "AR0793",
  "title": "A content review: a ticket of Kind content gets the five scores in its review and its worker (roadmap 132)",
  "date": "2026-12-14"
}
```

## Description

Posts, ads and other marketing copy go through a code review only, and a branch of Markdown posts skips review altogether. After this ticket a ticket of Kind `content` gets a content section in its review and in its worker's prompt: each piece scored 1 to 10 on copy, writing, picture, clarity and sounding human, every problem quoted with a rewrite, a FAIL under 8 on any score of any piece, handed back to the worker as any FAIL is; a project may add its own rules in `<criteriaDir>/content.md`; and a content ticket's branch is always reviewed. Roadmap entry 132, from the plan the owner approved on 2026-12-14 (AR-D815, `spec/features/AR0790-a-content-review-social-and-marketing-tickets-are-rated-on-copy-writing-picture/plan.md`).

## Goal

The owner asked for a reviewer that rates every post on copy, writing, picture, clarity and whether it sounds made by AI (AR0790). Entry 132 of `spec/roadmap.md` holds the detail; today `packages/delivery/roles/reviewer.md` judges code only, and `review-needed` answers `no review` for an all-Markdown branch.

- Kind: feat

## Done means

- Everything entry 132 of `spec/roadmap.md` lists under Delivers and Done means, tested as it says, its edge cases included (a content ticket's all-docs branch answers `review`; a non-content ticket keeps today's answers; a missing or unreadable ticket means not content; `content.md` present, missing, empty or a symlink).
- The line budget raise it names (delivery about +60) is recorded in this ticket's Decisions before the merge.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- What entry 132 names: `packages/core/src/ticket-template.ts`, `packages/core/templates/ticket.md`, `packages/delivery/src/content-review.ts` (new), `delivery.ts`, `review-needed.ts`, `packages/delivery/roles/content-review.md` (new), delivery's doc pages, one line each in `packages/orchestration/roles/coordinator.md` and `project.md`, `test/structure.test.ts`, and their tests.

Out:
- A project's own `content.md`: each project writes its own.
- A separate content review budget option (the plan kept the review budget).

## Decisions
- 2026-12-14: Ticket approved by the owner: AR0793, the content review of roadmap 132, on Fable, budget $13.62; the owner: "AR-D819 1" (AR-D819)
- 2026-12-16: AR0793 total budget raised to $25: it commits its work, finishes the tests and docs, runs the checks and goes to review; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D823)
- 2026-12-16: AR0793 total budget raised to $32: it fixes the npm run check failure, runs the checks and goes to review; the owner: "AR-D847 1, AR-D845 1, AR-D841 1, AR-D840 1, AR-D839 1, AR-D842 1" (AR-D839)
- 2026-12-16: AR0793 total budget raised to $40: it commits its extra test, runs check, test and mutate on its tip and goes to review; the owner: "AR-D851 1" (AR-D851)
- 2026-12-16: delivery's line budget in test/structure.test.ts goes from 2511 to 2558 (+47, within the Done means' "about +60"); recorded by the coordinator from the worker's report. After the merge the coordinator adds `content` to the Kind line of spec/features/_template/ticket.md (F1), which a worker branch cannot change.
- 2026-12-17: Merge AR0793: content tickets get the five-score review and are always reviewed; the owner: "AR-D853 1, AR-D854 1, AR-D855 1, AR-D856 1, AR-D857 1" (AR-D853)
