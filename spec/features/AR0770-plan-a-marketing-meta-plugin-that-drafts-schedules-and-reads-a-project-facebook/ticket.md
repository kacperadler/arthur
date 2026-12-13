# AR0770 - Plan: a marketing-meta plugin that drafts, schedules and reads a project Facebook Page and Instagram account, publishing only on the owner word

```json
{
  "id": "AR0770",
  "title": "Plan: a marketing-meta plugin that drafts, schedules and reads a project Facebook Page and Instagram account, publishing only on the owner word",
  "date": "2026-12-13"
}
```

## Description

A new plugin, `marketing-meta`, lets an agent work a project's Facebook Page and its linked Instagram professional account through Meta's Graph API: read the Page's and the account's posts, comments, messages and insights, prepare posts with their pictures, and schedule or publish them. Every publish, schedule, reply or ad change goes out only on the owner's recorded word, as every outside action does. A project names its Page and account in its project file; the token lives in an `ARTHUR_MARKETING_META_<INSTANCE>_...` variable.

## Goal

The owner, 2026-12-13: "i wanna add marketing-meta plugin so the marketing agent will manage our facebook and instagram pages". Today the owner publishes every post by hand in Meta Business Suite, with the coordinator giving him the texts, pictures and click-by-click steps; the three posts of one project took most of an afternoon of messages. The plugin follows the vision's rules: nothing listens (Graph API calls out; comments and messages are polled, never a webhook), no secret in config or chat, an outside action only on the owner's word.

- Kind: feat
- Plan: yes

## Done means

- A plan, approved by the owner, that settles:
  - Meta's side: the app, its mode, the permissions each feature needs (`pages_manage_posts`, `pages_read_engagement`, `instagram_basic`, `instagram_content_publish`, comments, messages, insights; `ads_management` only if ads are in), which need Meta's App Review or business verification, and the long-lived Page token's lifetime and renewal, each from Meta's documentation with links.
  - The commands, split into reads (any agent of the project) and writes (publish, schedule, delete, reply, hide a comment), each write tied to a recorded decision id, and refused inside a job, as `arthur dokploy`'s writes are.
  - Polling of comments and messages: how often, the events it emits, what wakes which agent, and the Graph API rate limits.
  - How a post's picture gets to Meta (Meta fetches it from a public URL for Instagram; Arthur exposes nothing), and how drafts are kept.
  - Whether ads (the Marketing API) are in the first version or a later one.
  - The tests: a fake Graph API answering in the shape Meta's documentation shows.
  - Its line budget, and its first roadmap entries.
- `spec/roadmap.md` holds the entries, each with Done means and edge cases (an expired token, a removed permission, a post Meta refuses, a schedule time in the past, a Page without a linked Instagram account, rate limiting).

## Decisions
- 2026-12-13: Plan approved by the owner: plan.md at afdb4f90; the owner: "AR-D778 yes" (AR-D778)
