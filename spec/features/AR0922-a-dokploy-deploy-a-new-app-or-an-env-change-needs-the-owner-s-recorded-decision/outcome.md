# AR0922 - Outcome

- Merged: 2027-01-02, `6a6dbe12`
- Branch: arthur/2027-01-01-worker-a2cdc0c5
- Reviews: review-1.md PASS
- Cost: worker $7.28, reviews $2.34; review rounds 1

## What went in

- README.md: says uptime's notices go to the project's chat and an agent's Dokploy write needs the recorded decision
- arthur.config.example.ts: the uptime and dokploy comments say the same
- docs/plugin-api.md: the `actor` row names session, schedule and dokploy; `decision.owner`, `orchestration.sessions` and `notice` name their new users and fields
- docs/setup.md: says an agent's Dokploy write needs `--decision <id>`
- packages/delivery/docs/commands/review.md: the hand-back's budget includes the owner's raise
- packages/delivery/roles/coordinator/review-failed.md: names the total the owner raised the budget to
- packages/delivery/src/hand-back.ts: comment says the budget is the one orchestration holds
- packages/delivery/test/review.test.ts: expects the new hand-back text
- packages/dokploy/docs/commands/dokploy.md: documents `--decision` and "The owner's decision"
- packages/dokploy/docs/dokploy.md: says which calls need the decision
- packages/dokploy/src/dokploy-api.ts: a write's first request asks for the decision before anything is sent
- packages/dokploy/src/dokploy-args.ts: parses `--decision` and tells writes from reads
- packages/dokploy/src/dokploy-command.ts: passes each write through the decision, an upload named by its hash too
- packages/dokploy/src/dokploy-decision.ts: builds the write's key and asks `decision.owner` once
- packages/dokploy/src/dokploy.ts: hands the host to the command
- packages/dokploy/test/dokploy-decision.test.ts: tests the decision on the writes
- packages/dokploy/test/dokploy.test.ts: expects the new usage line
- packages/marketing-meta/test/meta-writes.test.ts: expects the reworded refusal
- packages/orchestration/docs/commands/coordinator.md: describes the owner's raise of a pre-approved budget
- packages/orchestration/docs/commands/decision.md: describes the budget raise and the `outside` kind for Dokploy
- packages/orchestration/docs/commands/silent.md: says a site's notices pass and Dokploy questions stay open
- packages/orchestration/roles/coordinator.md: asks for `--decision` on Dokploy writes and a total in option 1 of a budget question
- packages/orchestration/roles/project.md: AR0726's one-line change to the project agent's role
- packages/orchestration/src/decision-use.ts: refusals name `--project` and fit any outside write
- packages/orchestration/src/plans.ts: the owner's recorded budget answer raises a pre-approved cap
- packages/orchestration/src/silent-end.ts: lets notices with `site` through the silent mode
- packages/orchestration/src/silent.ts: the `/silent` menu line names a site down
- packages/orchestration/test/decision-use.test.ts: expects the new refusal texts
- packages/orchestration/test/plans.test.ts: tests the budget raise
- packages/orchestration/test/silent.test.ts: tests the site notices and the menu line
- packages/telegram/docs/telegram.md: points to what the silent mode holds
- packages/uptime/docs/uptime.md: says where the notices go and that a redeploy needs the recorded decision
- packages/uptime/roles/coordinator/site-down.md: the redeploy step asks for an `outside` decision and deploys with it
- packages/uptime/src/uptime.ts: sends a site's notices to its project agent's chat, with `site`
- packages/uptime/test/uptime.test.ts: tests where the notices go
- spec/features/AR0929-a-site-that-is-down-is-told-in-the-chat-of-its-project-also-while-the-silent/findings.md: AR0929's findings
- spec/roadmap.md: records AR0922, AR0929 and AR0726 in their entries
- test/site-down-silent.test.ts: tests across plugins a site's notice while the silent mode is on
- test/structure.test.ts: raises dokploy's line budget to 950

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2791/2864 passed.

## Left open

- Deferred (client summary): F1. an agent that changes `ARTHUR_ORCHESTRATION_FOLDER` passes as the owner's terminal
