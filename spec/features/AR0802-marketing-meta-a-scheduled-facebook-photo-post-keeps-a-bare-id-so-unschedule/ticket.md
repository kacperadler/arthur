# AR0802 - marketing-meta: a scheduled Facebook photo post keeps a bare id, so unschedule refuses it and delete leaves its draft scheduled

```json
{
  "id": "AR0802",
  "title": "marketing-meta: a scheduled Facebook photo post keeps a bare id, so unschedule refuses it and delete leaves its draft scheduled",
  "date": "2026-12-16"
}
```

## Description

`arthur meta schedule` records a scheduled photo post under the id Meta answered, and for a scheduled photo Meta answers a bare id, not `<page id>_<post id>`. `arthur meta unschedule` accepts only the full form, so no scheduled photo draft can be taken off the schedule; and `arthur meta delete facebook <page id>_<post id>` then does not set the draft back to a draft, because the ids differ. The owner's scheduled posts are taken down by hand with delete and the draft stays marked scheduled.

## Goal

Evidence, 2026-12-16 about 22:40, from a project agent:
- `arthur meta unschedule 4` refused: `draft <project>/4's facebook id (122102410383581404) is not on project <project>'s Page (1561753227012769_...)`. The draft.json written by `meta schedule` holds the bare `122102410383581404`.
- `packages/marketing-meta/src/meta-writes.ts:63`: `id = text(field(answer, "post_id") ?? field(answer, "id"))`. When `POST <page>/photos` with `published: false` and `scheduled_publish_time` answers no `post_id`, the bare photo `id` is kept.
- `meta-writes.ts:102-103`: unschedule needs `<page id>_<digits>` and refuses anything else, before any request.
- `meta-writes.ts:126`: delete resets a draft only when `draft.states.facebook.id === post`, so the bare id never matches the full id delete takes.
- The fake Graph API answers `POST <page>/photos` always with both `id` and `post_id` (`packages/marketing-meta/test/fake-graph.ts:135`), so no test meets the bare answer.
- Kind: fix

## Done means

- A scheduled photo post is recorded under an id unschedule and delete accept: the full `<page id>_<post id>` when Meta gives it; when Meta answers only a bare id, the worker finds from Meta's documentation (and says which page) what that id is and how the full post id is reached, and records that, never a guessed join of the Page id and a photo id.
- A draft already recorded with a bare id (as the project's draft 4 is) can be unscheduled, or the refusal names the one command that works; tested with a draft.json that holds a bare id.
- `arthur meta delete facebook <page id>_<post id>` sets back to a draft the draft whose recorded id is that post, in either recorded form; tested.
- A draft left marked scheduled for a post already deleted on Meta (a project's draft 4 after `delete facebook` with the full id, 2026-12-16) can be set back to a draft: unschedule finds Meta answers the post is gone and records the draft as a draft instead of failing, with no write to Meta; tested with the fake API answering "does not exist".
- The fake Graph API can answer a scheduled photo as Meta does (bare id), and a test schedules, then unschedules, a photo draft end to end with no refusal.
- Every write stays gated by the owner's recorded decision; no new request before the decision.
- `npm run check`, `npm test` and `npm run mutate` pass on the tip.

## Scope

In:
- `packages/marketing-meta/src/meta-writes.ts`: the id kept at schedule, unschedule's check, delete's draft reset.
- `packages/marketing-meta/test/fake-graph.ts` and the meta writes tests: the bare-id answer and the three cases above.
- `packages/marketing-meta/docs/commands/meta.md`: what id a scheduled draft keeps, if it says.

Out:
- Instagram writes: AR0782.

## Decisions

- 2026-12-16: Source: a finding of a project agent, confirmed by the coordinator in meta-writes.ts.
- 2026-12-17: AR0802 approved: unschedule of a scheduled Facebook photo post, draft reset after delete, stuck draft reset; the owner: "AR-D853 1, AR-D854 1, AR-D855 1, AR-D856 1, AR-D857 1" (AR-D854)
- 2026-12-17: Run the AR0802 worker with no budget limit (--budget 0); the owner: "AR-D853 1, AR-D854 1, AR-D855 1, AR-D856 1, AR-D857 1" (AR-D855)
- 2026-12-17: marketing-meta's line budget in test/structure.test.ts goes from 1951 to 2012 (+61; new file `meta-post.ts` at 47 lines), no file into yellow or red; the package was at exactly 1951, so any fix needed a raise; recorded by the coordinator from the worker's report.
- 2026-12-17: After the review's FAIL, marketing-meta's line budget goes from 2012 to 2014 (+2, 1951 to 2014 in all): the refusal of a lookup that cannot read to the end of the scheduled posts; recorded by the coordinator from the worker's report.
