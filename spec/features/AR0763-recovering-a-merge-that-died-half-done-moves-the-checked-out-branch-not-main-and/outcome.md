# AR0763 - Outcome

- Merged: 2026-12-12, `42bd9d6b`
- Branch: arthur/2026-12-11-worker-9859a39e
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $7.13, reviews $0.96; review rounds 2

## What went in

- fix(AR0763): a dead merge's recovery moves main alone
- chore(AR0763): delivery's line budget raised by 6
- test(AR0763): a recovery reads main's own ref, not HEAD's
- refactor(AR0763): merging is written once, with main beside the job
- test(AR0763): a read-tree refusal names Git's last line
- test(AR0763): docker's no-label row looks for its own job's names
- refactor(AR0763): drop the recovery's unreachable refusal checks
- test(AR0763): read-tree's refusal line comes from this Git

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1926/1998 passed.

## Left open

- Findings: none; no findings.md on this ticket.
