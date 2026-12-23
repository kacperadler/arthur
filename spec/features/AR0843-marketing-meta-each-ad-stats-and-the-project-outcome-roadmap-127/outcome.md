# AR0843 - Outcome

- Merged: 2026-12-23, `84b617ef`
- Branch: arthur/2026-12-23-worker-ac0403ba
- Reviews: review-1.md PASS
- Cost: worker $4.12, reviews $1.91; review rounds 1

## What went in

- README.md: the marketing-meta line says each ad's stats are built; changes and judging are still to come.
- arthur.config.example.ts: the marketing-meta comment names `arthur meta ads stats` and `ads.outcomes`.
- test/structure.test.ts: `marketing-meta`'s line budget is 2228.
- packages/marketing-meta/docs/commands/meta.md: usage and a section on `ads stats`, its output, result mapping, outcomes command and refusals.
- packages/marketing-meta/docs/marketing-meta.md: names entry 127 and adds the owner's smoke run for it.
- packages/marketing-meta/src/ads-stats.ts: new; prints each ad's numbers per day and since the start, in the account's time zone, with sign-ups.
- packages/marketing-meta/src/ads-outcomes.ts: new; runs the outcomes command with only `PATH` and `HOME` and a 60 s limit, and returns the counts or why there are none.
- packages/marketing-meta/src/ads-commands.ts: exports the pager, which now takes any query, and the campaign lookup for `stats` to reuse.
- packages/marketing-meta/src/meta-ads.ts: exports the list of kept campaign names, shared by `ads status` and `ads stats`.
- packages/marketing-meta/src/meta-command.ts: routes `ads stats` with its optional campaign and `--days`.
- packages/marketing-meta/src/marketing-meta.ts: the header comment names entry 127.
- packages/marketing-meta/test/meta-ads-stats.test.ts: new; tests `ads stats` and the outcomes command, including the ticket's edge cases.
- packages/marketing-meta/test/fake-graph.ts: the fake answers campaign insights and `effective_status`, returning only the fields asked for.
- packages/marketing-meta/test/fake-shapes.test.ts: checks the four new routes against their recorded shapes.
- packages/marketing-meta/test/marketing-meta-shapes.json: records those four routes, their sources and date, and the result mapping.
- packages/marketing-meta/test/meta-ads-campaign.test.ts: expects the new paging refusal wording.
- spec/features/AR0843-marketing-meta-each-ad-stats-and-the-project-outcome-roadmap-127/findings.md: new; F1 to F4.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2228/2301 passed.

## Left open

- Deferred (client summary): F1. Sign-ups of two campaigns with an ad of the same name cannot be told apart
- Deferred (client summary): F2. ads create silently skips an ad or ad set named constructor
- Deferred (client summary): F3. The vision still says roadmap 127 is to come
- Deferred (client summary): F4. The outcomes command runs a repository script outside the sandbox
- Deferred (client summary): F5. a failing outcomes command can print a credential
- Deferred (client summary): F6. text from outside reaches the agent uncapped and unmarked
- Deferred (client summary): F7. without a campaign name, one refusal by Meta hides every campaign
- Deferred (client summary): F8. the 60 s limit kills only the command itself
