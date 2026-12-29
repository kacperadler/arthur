# AR0832 - Outcome

- Merged: 2026-12-29, `e3fa7dc1`
- Branch: arthur/2026-12-29-worker-20f7246c
- Reviews: review-1.md PASS
- Cost: worker $1.12, reviews $0.64; review rounds 1

## What went in

- packages/orchestration/roles/project.md: says a role agent may use `arthur meta` for its own project alone, writes only on the owner's recorded word, and works with drafts and tickets where the project names no Meta accounts
- spec/roadmap.md: entry 116's role text says the same, without the claim that the plugin routes by `job`
- spec/features/AR0832-the-project-role-still-says-the-marketing-agent-works-with-drafts-and-tickets/findings.md: new, holds F1 on marketing-meta's messages reaching the lead only

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2499/2572 passed.

## Left open

- Deferred (client summary): F1. What marketing-meta reports later reaches the project's lead, never the role agent that uses it
