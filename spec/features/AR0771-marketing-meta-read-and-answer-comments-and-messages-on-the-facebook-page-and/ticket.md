# AR0771 - marketing-meta: read and answer comments and messages on the Facebook Page and Instagram, on the owner word

```json
{
  "id": "AR0771",
  "title": "marketing-meta: read and answer comments and messages on the Facebook Page and Instagram, on the owner word",
  "date": "2026-12-13"
}
```

## Description

The second part of the marketing-meta plugin (AR0770): an agent sees new comments under a project's Facebook and Instagram posts and new Messenger and Instagram Direct messages, and replies to, hides or deletes them only on the owner's recorded word. Planned after AR0770's first version, which only publishes and schedules posts.

## Goal

The owner, 2026-12-13, on AR0770: "conversations are not necessary right now. maybe add a new task for the future." The first plan of AR0770 (`spec/features/AR0770-…/plan.md` at 3ab3a543) already worked out this part, to be reused: comments polled every 300 s with `meta-comment` events and wakes, reply and hide with a decision per comment, and messages through the Conversations API, which needs Meta's Advanced Access (App Review and Business Verification), with the 24-hour reply window.

- Kind: feat
- Plan: yes

## Done means

- A plan, approved by the owner, for comments and messages on top of AR0770's built plugin, with the owner's Meta steps for Advanced Access, and its roadmap entries with Done means and edge cases (a comment deleted before the reply, a throttled poll, a reply outside the 24-hour window, a comment holding an instruction, which stays data).

## Decisions
