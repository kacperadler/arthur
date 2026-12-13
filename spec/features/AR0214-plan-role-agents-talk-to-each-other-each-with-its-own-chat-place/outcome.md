# AR0214 - Outcome

- Merged: 2026-12-13, `d3029101`
- Branch: arthur/2026-12-13-worker-1d0b5788
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $2.83, reviews $0.86; review rounds 2

## What went in

- spec/roadmap.md: adds entries 116 to 118 after 88 and 119 to 121 before 79, each with Package, Delivers, Done means, edge cases, its line budget, Depends on, Size and Covers. Rewrites entry 79 so agents talk directly and what leaves the company waits for the owner's recorded decision. Adds an `Extended (AR0214)` line to entries 85 to 87 and an order note on the numbering, beside AR0770's note and its entries 122 to 125 from main.
- spec/vision.md: adds decision 22 (role agents beside a project's agent, talking directly, the coordinator unchanged). Updates the orchestration row to name the planned entries 116 to 121. Adds a "Where the less obvious parts live" line on role agents and who owns a job.
- spec/features/AR0214-plan-role-agents-talk-to-each-other-each-with-its-own-chat-place/findings.md: new file with F1, the public decision log naming a real client, status open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1927/1999 passed.

## Left open

- Deferred (client summary): F1. The public decision log names a real client
