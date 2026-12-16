# AR0791 - Plan: marketing-meta posts videos, Facebook and Instagram Reels, and Stories, on the owner word

```json
{
  "id": "AR0791",
  "title": "Plan: marketing-meta posts videos, Facebook and Instagram Reels, and Stories, on the owner word",
  "date": "2026-12-14"
}
```

## Description

`arthur meta` drafts hold a text and one JPEG picture: roadmap 123 and 124 publish photo posts only. Short vertical videos made for a project (Reels) and Stories still have to be posted by hand. After this ticket a plan settles how a draft holds a video, and how it is published or scheduled as a Facebook Reel and an Instagram Reel, and how a picture or a video goes out as a Facebook Page Story and an Instagram Story, each only on the owner's recorded decision, as the photo posts are.

## Goal

The owner, 2026-12-14, asking what the plugin will do: "create post on insta, on fb, add shorts ect". The roadmap (122 to 129) has no video, Reel or Story; a project's first Reel was made today and is uploaded by hand.

- Kind: feat
- Plan: yes

## Done means

- A plan, approved by the owner, that settles from Meta's Graph API documentation (with links): Facebook Reels (`/{page}/video_reels`, its upload phases) and Instagram Reels (`media_type=REELS` on the container); Facebook Page Stories (photo and video) and Instagram Stories (`media_type=STORIES`), what Meta allows for each (stickers, links, scheduling, the 24 hours they last); the video limits (format, length, size, aspect); how a video reaches Meta when Arthur exposes nothing (a resumable upload to Meta, as the Instagram picture goes through the Page); a cover image; drafts with a video or a Story; the decision key and hash; scheduling; the line budget; the roadmap entries and their order against 124 to 129.

## Scope

In:
- The plan only (`plan.md` beside this ticket).

Out:
- Any code before the plan is approved.

## Decisions
- 2026-12-16: Plan approved by the owner: plan.md at fe1919b8; the owner: "AR-D820 1, AR-D821 1, AR-D822 1, AR-D823 1, AR-D824 1, AR-D825 yes, AR-D826 yes, AR-D827 yes, AR-D828 yes, AR-D829 yes, AR-D830 yes" (AR-D821)
- 2026-12-16: Run AR0791 on the Fable model with no budget limit (--budget 0); the owner: "AR-D836 1, AR-D835 1, AR-D834 1" (AR-D834)
