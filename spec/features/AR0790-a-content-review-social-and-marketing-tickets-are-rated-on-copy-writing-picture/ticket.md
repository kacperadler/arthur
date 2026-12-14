# AR0790 - A content review: social and marketing tickets are rated on copy, writing, picture, clarity and sounding human, and pass at 8 of 10

```json
{
  "id": "AR0790",
  "title": "A content review: social and marketing tickets are rated on copy, writing, picture, clarity and sounding human, and pass at 8 of 10",
  "date": "2026-12-14"
}
```

## Description

A ticket that writes posts, ads or other marketing copy goes through the code review only: nothing judges whether the text reads well or sounds written by a machine. After this ticket every project's social and marketing tickets get a content review before the owner sees them: a read-only reviewer rates each piece 1 to 10 on copy, writing, picture, clarity and sounding human (not AI), quotes each problem with a rewrite, and passes only at 8 or more on every score; under 8 goes back to the worker, as a FAIL does. A project may add its own rules for it in its criteria.

## Goal

The owner, in a project's chat on 2026-12-14, relayed by that project's agent: "all posts should has a reviewer agent that will give a reting based on copy, writing, image, clarity and if it sounds like made by ai (it should not)", and "when we plan the posts there should be an review step ... create a skill / agent step / agent for that". That agent ran such a reviewer by hand on one ticket: its first five posts scored 4.6 to 6.2 of 10, all under 8 on sounding human, and went back for a rewrite. Today `packages/delivery/roles/reviewer.md` and the review kind judge code only.

- Kind: feat
- Plan: yes

## Done means

- A plan, approved by the owner, that settles:
  - The shape: a new job kind (`content-review`) with its own role, or a section of the existing review that a ticket's kind turns on, or a skill; the simplest that holds, with why.
  - Which tickets get it: a ticket kind (for example `content`) or a line in the ticket, and how the coordinator and the project agent set it.
  - The five scores, their scale, the 8-of-10 pass on each, and how quotes and rewrites are written (the reviewer never edits the branch).
  - Where it runs: before the code review, after it, or instead of it for a ticket with no code; how a below-8 goes back to the worker, as delivery's FAIL hand-back does, and how many rounds before the owner is asked.
  - Its budget, from what the hand-run review cost.
  - A project's own content rules (tone, language, words to avoid) in its criteria files, read by that reviewer.
  - Its tickets and roadmap entry.

## Scope

In:
- The plan only (`plan.md` beside this ticket).

Out:
- Any code before the plan is approved.

## Decisions
- 2026-12-14: Plan approved by the owner: plan.md at cd38fbf9; the owner: "AR-D815 1" (AR-D815)
