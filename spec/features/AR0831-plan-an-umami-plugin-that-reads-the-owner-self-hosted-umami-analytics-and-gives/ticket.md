# AR0831 - Plan: an umami plugin that reads the owner self-hosted Umami analytics and gives the coordinator and project agents the numbers to analyse

```json
{
  "id": "AR0831",
  "title": "Plan: an umami plugin that reads the owner self-hosted Umami analytics and gives the coordinator and project agents the numbers to analyse",
  "date": "2026-12-20"
}
```

## Description

The owner runs his own Umami, a self-hosted web analytics server, and some of his sites already send their visits to it. He wants Arthur to read that data and analyse it: the coordinator and each project's agent get a project's visits, pages, referrers, events and trends, and can answer "how is the site doing" or spot a drop without him opening Umami. This ticket is the plan: what the plugin reads, how it signs in, what it shows and to whom, split into tickets.

## Goal

- Plan: yes
- Kind: feat

What exists (read 2026-12-20, data):
- Umami's API (docs.umami.is, "Authentication", "Common endpoints", "Automate reporting with the API"): on a self-hosted server the base is `<instance>/api`. Sign-in is a username and password to `POST /api/auth/login`, which returns a bearer token, or an API key where the version offers one. Read endpoints include `GET /api/websites`, `/api/websites/{id}/stats` (pageviews, visitors, visits, bounces, time on site, with a comparison period), `/pageviews` (over time, by interval and time zone) and `/metrics` (top pages, referrers, countries, browsers, campaigns, events).
- In Arthur: the `uptime` plugin already watches each project's sites; `dokploy` and `marketing-meta` show the shape of a plugin with named instances, a token in an `ARTHUR_<PLUGIN>_<INSTANCE>_<WHAT>` variable and a per-project piece (`dokploy.project(...)`); `stats` and the morning report show how numbers reach the owner.

The plan decides, with evidence:
1. Sign-in: API key or username and password, which the owner's Umami version supports, a token kept in memory and renewed, never written to disk or printed; a read-only Umami user recommended.
2. What it reads and the commands: e.g. `arthur umami sites`, `arthur umami stats <project> [--from --to --compare]`, `metrics`, `pageviews`, events; a project's piece naming its website id; output small enough for a model's turn.
3. Who uses it: the coordinator, a project's own agent (only its own project's site, as `arthur meta` is for marketing-meta), and whether a job may (it holds no secret today).
4. The analysis: what Arthur does with the numbers beyond printing them, e.g. a weekly line in the morning report, a drop compared with the previous period, and what stays the agent's judgement.
5. Network: the instance reached over https, or http only on a private or Tailscale address, as for dokploy; nothing listens.
6. What it leaves out or asks the owner: writing to Umami (websites, users, reports), session replays and heatmaps, raw visitor data.

## Done means

- `plan.md` in this folder answers points 1 to 6 above, each with what was read or measured and where (a page and the date it was read, a command and its output against the owner's instance, read-only), and marks anything not run as `[INFERENCE]`.
- It holds the styleguide: a plugin package `packages/umami/`, no runtime dependency, no import of another plugin, the secret only in an `...Env` variable, English only, a first line budget proposed for the owner.
- It splits the build into tickets, each small enough for one worker, in order, each with its Done means and the tests that prove it against the fake host and a fake Umami that answers in the shape of its documentation.
- It lists the open questions for the owner, each with options and a recommendation.

## Scope

In:
- `spec/features/AR0831-plan-an-umami-plugin-that-reads-the-owner-self-hosted-umami-analytics-and-gives/plan.md`: the plan.

Out:
- Any code: the tickets the plan names build it, each on the owner's approval.
- Any write to the owner's Umami.

## Decisions

- 2026-12-20: Source: the owner asked on Discord: "i have self hosted umami, can we add plugin to arthur for this? for getting data and analizye it?"
- 2026-12-20: Plan approved by the owner: plan.md at ca44c84b; the owner: "AR-D888 yes" (AR-D888)
