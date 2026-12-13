# AR0772 - Plan: marketing-meta reads each ad result, says which ads work and proposes changes, applied only on the owner word

```json
{
  "id": "AR0772",
  "title": "Plan: marketing-meta reads each ad result, says which ads work and proposes changes, applied only on the owner word",
  "date": "2026-12-13"
}
```

## Description

The owner runs Meta ads for his projects and wants Arthur to read how each ad does, say which ads work and which do not, and propose how to improve them. Today he reads Ads Manager by hand each morning and copies the numbers into a note. This ticket plans that part of the `marketing-meta` plugin: reading ad results, comparing ads, and proposing changes; a change reaches Meta only on the owner's yes to that exact change.

## Goal

- Plan: yes
- Kind: feat

The approved plan of AR0770 (AR-D778, `plan.md`) leaves ads out: its line 199 keeps them as a Later roadmap entry 125, "ads through the Marketing API, planned with the owner before any code", and its line 10 leaves insights out. The owner asked for this on 2026-12-13: "ads manager should be able to analyse the ads and see wich one goes good, wich bad and improve them". This ticket is that plan.

What the plan settles:

- Reading: each ad's results from the Marketing API insights (amount spent, impressions, reach, frequency, link clicks, CTR, cost per link click, the results the ad set optimizes for), per day and since the start, with the permission it needs (`ads_read`) and how the owner grants it once, as the Page token of AR0770 is granted.
- Judging: how Arthur says an ad works or does not: the numbers it compares, the least data before it judges (spend, impressions or days), and the project's own outcome beside Meta's numbers where the project gives one (visits and sign-ups counted per ad through the ad link's UTM tags, read by a command the project names), so an ad with cheap clicks and no sign-ups is not called good.
- Proposing: the changes it may propose (pause an ad, move budget between ads or ad sets, a new text or picture as a draft ad), each a proposal with its reason in numbers.
- Applying: every change that reaches Meta (pause, resume, budget, a new ad) is an outside action and goes live only on the owner's yes to that exact change, as AR0770's posts do; the plan says whether that decision kind is AR0770's own.
- When it runs: a daily report the owner can read on his phone, from a schedule entry, and on demand.

## Done means

- `plan.md` in this folder, approved by the owner, covering each point of the Goal, with the Marketing API pages it relies on quoted and linked, and what is not available directly with options.
- The plan names the roadmap entries it adds after AR0770's 122 to 125, or replaces 125, and the plugin's line budget after it.
- The plan's worker writes only `spec/roadmap.md`, as AR0770's did; the code comes in those entries' own tickets.

## Scope

In:
- `spec/features/AR0772-plan-marketing-meta-reads-each-ad-result-says-which-ads-work-and-proposes/plan.md`: the plan.
- `spec/roadmap.md`: the entries, by the worker after approval.

Out:
- Posts, drafts and scheduling: AR0770.
- Comments and messages: AR0771.
- Creating a whole campaign from nothing, and any change to Meta without the owner's yes.

## Decisions
