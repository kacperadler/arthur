# AR0731 - Outcome

- Merged: 2026-12-27, `f7cedff5`
- Branch: arthur/2026-12-27-worker-83ba2c91
- Reviews: review-1.md PASS
- Cost: worker $0.79, reviews $0.55; review rounds 1

## What went in

- site/scripts/roadmap.ts: a ticket names its roadmap entry by `Roadmap <N>:` at its title's start or `(roadmap <N>)` / `(roadmap <N>, <words>)` at its end; a range names none.
- site/test/roadmap.test.ts: tests each title form, ranges, mid-title mentions and a missing entry named at a title's end; the `Tickets:` line test no longer relies on a title that names the entry itself.
- site/README.md: describes both title forms and says the build fails on any title naming an entry the roadmap does not have.
- spec/roadmap.md: the `Tickets:` key is needed only when a title has neither form.
- spec/features/AR0731-the-roadmap-page-counts-a-ticket-titled-roadmap-n-as-entry-n-s/findings.md: new, with F1 open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2458/2531 passed.

## Left open

- Deferred (client summary): F1. An entry shows as built once any one of its tickets merges
