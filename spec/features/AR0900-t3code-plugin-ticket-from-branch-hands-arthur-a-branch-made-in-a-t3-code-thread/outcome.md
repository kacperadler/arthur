# AR0900 - Outcome

- Merged: 2027-01-01, `cea2f51a`
- Branch: arthur/2027-01-01-worker-f355b7b6
- Reviews: review-1.md PASS
- Cost: worker $5.29, reviews $1.31; review rounds 1

## What went in

- README.md: says t3code is built and hands over a ticket or a finished branch; its small diagram shows t3code as built
- arthur.config.example.ts: the t3code comment names the branch hand-over
- arthur.mmd: t3code hands over a ticket or a branch, and is marked built
- docs/architecture/core-and-plugins.mmd: the same for its t3code box
- docs/architecture/versions.mmd: t3code is marked built
- docs/setup.md: the t3code paragraph names the branch hand-over
- packages/t3code/docs/commands/mcp.md: documents `ticket_from_branch`, its ticket, its kept commit and its refusals
- packages/t3code/docs/t3code.md: names both hand-over tools and has the steps from a thread's branch to main
- packages/t3code/src/branch.ts: new; finds and checks the branch's commit, and keeps, lists and lets go of the handover refs
- packages/t3code/src/hand-over.ts: holds `ticket_new` and `ticket_from_branch`, writes their tickets, and lets go of the commits of closed tickets
- packages/t3code/src/t3code.ts: lets go of kept commits on `ticket-moved`; its summary names the branch
- packages/t3code/src/ticket-text.ts: new; the checks of a hand-over's texts, moved from `hand-over.ts`, now naming the tool that was called
- packages/t3code/test/hand-over.test.ts: pins the arguments of both tools
- packages/t3code/test/t3code.test.ts: pins the tool list and summary, and tests four hand-overs at once and the ref's removal through the real CLI
- packages/t3code/test/ticket-from-branch.test.ts: new; the tests of every branch case
- spec/features/AR0900-t3code-plugin-ticket-from-branch-hands-arthur-a-branch-made-in-a-t3-code-thread/findings.md: new; F1, the vision's t3code row
- test/structure.test.ts: the t3code line budget is 1000

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2768/2841 passed.

## Left open

- Deferred (client summary): F1. The vision's t3code row does not say the plugin is built
- Deferred (client summary): F2. Uncommitted changes go unseen while the thread's worktree is mid-rebase or detached
- Deferred (client summary): F3. A failed `update-ref` leaves a half-made ticket
- Deferred (client summary): F4. One missing `ticket.md` of an open hand-over blocks every later hand-over in that repository
