# AR0813 - Outcome

- Merged: 2026-12-18, `f85995a3`
- Branch: arthur/2026-12-18-worker-5aebe0f5
- Reviews: review-1.md PASS
- Cost: worker $2.31, reviews $0.62; review rounds 1

## What went in

- packages/marketing-meta/src/ads-campaign.ts: the campaign POST of `ads create` sends `is_adset_budget_sharing_enabled=false`.
- packages/marketing-meta/src/graph-api.ts: the plain refusal line adds Meta's `error_user_title` and `error_user_msg` after `message` when `error_user_msg` is present and not blank; the 190, 270, permission and throttle lines are unchanged.
- packages/marketing-meta/test/fake-graph.ts: `graphError` takes an optional `user` (title, msg; `{}` for none); `SHARING_REFUSED` is Meta's 100/4834011 body; the campaign route refuses a POST without the field or a campaign budget; a route may answer with a status other than 200.
- packages/marketing-meta/test/meta-ads-campaign.test.ts: the campaign POST's fields include the sharing flag; a new test pins the refusal with title and message, with message only, with neither, with title only, with a blank message, and the exact 190, 200, 613 and 270 lines.
- packages/marketing-meta/test/fake-shapes.test.ts: its campaign POST sends the sharing flag, as `ads create` does.
- packages/marketing-meta/test/instagram-writes.test.ts: its error 9004 comes without user fields, so its plain line reads as before.
- packages/marketing-meta/test/meta-ads.test.ts: its error 199 comes without user fields.
- packages/marketing-meta/test/meta-command.test.ts: its errors 1 and 300 come without user fields.
- packages/marketing-meta/test/meta-stats.test.ts: its insights error 100 comes without user fields.
- packages/marketing-meta/test/meta-writes.test.ts: its photo and unschedule errors come without user fields.
- packages/marketing-meta/docs/commands/meta.md: `ads create` names `is_adset_budget_sharing_enabled=false` and why; the refusal list describes the plain line with Meta's reason after it.
- spec/roadmap.md: entry 126's campaign POST names `is_adset_budget_sharing_enabled=false` (AR0813).
- test/structure.test.ts: marketing-meta's line budget goes from 2014 to 2018.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2121/2194 passed.

## Left open

- Findings: none; no findings.md on this ticket.
