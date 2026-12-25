# AR0854 - Outcome

- Merged: 2026-12-25, `237e4d14`
- Branch: arthur/2026-12-25-worker-c4b98159
- Reviews: review-1.md PASS, review-2.md PASS
- Cost: worker $1.46, reviews $1.64; review rounds 2

## What went in

- arthur.mmd: a "Marketing plugins" group with marketing-meta (partly built), reels-editor and umami (built), linked to the host, with Meta and Umami outside.
- docs/architecture/core-and-plugins.mmd: a "Marketing" group with the three plugins, marketing-meta now partly built and naming ads, reels-editor's calls to speak and listen, and links to Meta and Umami.
- docs/architecture/versions.mmd: a group beside the numbered later plugins with the three, linked to the core, Meta and Umami, and a "partly built" style.
- README.md: the diagram has a marketing plugins node naming the three, linked to the core, Meta and Umami.
- spec/features/AR0854-the-architecture-diagrams-and-the-readme-diagram-miss-marketing-meta-reels/findings.md: new, with F1 (dotted arrows for built links) and F2 (activity missing from the README diagram).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2376/2449 passed.

## Left open

- Deferred (client summary): F1. arthur.mmd draws built links as planned
- Deferred (client summary): F2. The README diagram leaves out activity
