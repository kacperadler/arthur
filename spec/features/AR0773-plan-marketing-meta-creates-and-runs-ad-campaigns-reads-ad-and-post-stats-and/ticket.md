# AR0773 - Plan: marketing-meta creates and runs ad campaigns, reads ad and post stats, and improves the ads, each change on the owner word

```json
{
  "id": "AR0773",
  "title": "Plan: marketing-meta creates and runs ad campaigns, reads ad and post stats, and improves the ads, each change on the owner word",
  "date": "2026-12-13"
}
```

## Description

The owner wants Arthur, not himself, to run his Meta ads: create a project's campaign, its ad sets and ads from a brief, read how each ad and each post does, say which ads work and which do not, and change them. He does not open Ads Manager. Every action that reaches Meta, and above all one that spends money, goes live only on his yes to that exact action. This ticket plans that part of the `marketing-meta` plugin; it replaces AR0772, which left campaign creation out.

## Goal

- Plan: yes
- Kind: feat

The approved plan of AR0770 (AR-D778, `plan.md`) covers posts only: its line 199 keeps ads as a Later roadmap entry 125, "ads through the Marketing API, planned with the owner before any code", and its line 10 leaves insights out. The owner, 2026-12-13: "ads manager should be able to analyse the ads and see wich one goes good, wich bad and improve them", then "I wont setup campaign, we created this plugin for you to setup the campaigns, if this is not in ticket add this, also this about stats". This ticket is that plan.

What the plan settles:

- Setup: what the owner does once (the ad account, a payment method, the app's Marketing API access, the permissions `ads_management` and `ads_read`, the token beside AR0770's), with each step on the plugin's doc page, and what Meta refuses to let an app do so it stays his.
- Creating: a campaign from a brief in the project's repository (objective, total or daily budget, start and end dates, audience by place, age and interests, placements, each ad's text, picture and link with its UTM tags): the campaign, its ad sets and ads created paused, then shown to the owner whole (budget, dates, audience, every ad as it will look) and started only on his yes to that exact campaign. The first brief is the owner's 14-day test of 500 zł in one project's repository.
- Stats: each ad's results from the Marketing API insights (spend, impressions, reach, frequency, link clicks, CTR, cost per link click, the results the ad set optimizes for), per day and since the start; and each post's reach and engagement from the Page and Instagram insights, which AR0770 leaves out.
- Judging: how Arthur says an ad works: the numbers it compares, the least data before it judges, and the project's own outcome beside Meta's numbers where the project gives one (sign-ups per ad from the UTM tags, read by a command the project names), so an ad with cheap clicks and no sign-ups is not called good.
- Improving: the changes it proposes (pause or resume an ad, move budget between ads or ad sets, a new text or picture as a new ad, end the campaign), each with its reason in numbers, applied only on the owner's yes to that exact change; whether that decision kind is AR0770's own.
- Money: a cap on what any campaign may spend that only the owner sets, checked before every create or budget change, and what happens when Meta's spend passes it.
- When it runs: a daily report the owner reads on his phone, from a schedule entry, and on demand.

## Done means

- `plan.md` in this folder, approved by the owner, covering each point of the Goal, with the Marketing API and insights pages it relies on quoted and linked, and what is not available directly with options.
- The plan names the roadmap entries it adds after AR0770's 122 to 124, replacing Later entry 125, their order against AR0770's code entries, and the plugin's line budget after it.
- The plan's worker writes only `spec/roadmap.md`, as AR0770's did; the code comes in those entries' own tickets.

## Scope

In:
- `spec/features/AR0773-plan-marketing-meta-creates-and-runs-ad-campaigns-reads-ad-and-post-stats-and/plan.md`: the plan.
- `spec/roadmap.md`: the entries, by the worker after approval.

Out:
- Publishing and scheduling posts: AR0770.
- Comments and messages: AR0771.
- Any change on Meta, and any spend, without the owner's yes.

## Decisions
- 2026-12-13: Plan approved by the owner: plan.md at 1f140736; the owner: "AR-D779 yes" (AR-D779)
