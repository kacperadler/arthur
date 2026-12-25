# AR0854 - The architecture diagrams and the README diagram miss marketing-meta, reels-editor and umami

```json
{
  "id": "AR0854",
  "title": "The architecture diagrams and the README diagram miss marketing-meta, reels-editor and umami",
  "date": "2026-12-22"
}
```

## Description

Arthur's map, its three architecture diagrams and the diagram in the README, leaves out the plugins built for the owner's marketing work: marketing-meta, reels-editor and umami. After this ticket each diagram shows them, with their links to the core and to the outside service they reach.

## Goal

The vision says Arthur stays small enough to understand from its map, and the map misses the work being built now. Evidence, from the audit of 2026-12-22 (F3 of AR0820):

- `reels-editor` and `umami` are in none of `arthur.mmd`, `docs/architecture/core-and-plugins.mmd` and `docs/architecture/versions.mmd`; `marketing-meta` is only in `core-and-plugins.mmd:65`.
- `arthur.mmd:2` says its status is read from `packages/` and `spec/build.json`; its plugin subgraphs (`:45-83`) list none of the three.
- `README.md:72` and `:76`: the README's mermaid block names none of them, while its Features lines `:49` (marketing-meta) and `:56` (reels-editor) describe two.
- `versions.mmd:8-10`: no box lists any of the three.
- `README.md:68`: the public site's diagram page is drawn from `arthur.mmd`.

- Kind: docs

## Done means

- `arthur.mmd`, `docs/architecture/core-and-plugins.mmd`, `docs/architecture/versions.mmd` and the README's mermaid block each name marketing-meta, reels-editor and umami, each with its link to the host and to its outside service (Meta, Umami), and each marked as built or partly built as the board says.
- Each diagram still renders: the project's own diagram check, if `npm run check` or `npm test` covers it, passes; otherwise the worker renders each changed block once and says how.
- `npm run check` and `npm test` pass.

## Scope

In:
- `arthur.mmd`, `docs/architecture/core-and-plugins.mmd`, `docs/architecture/versions.mmd`, `README.md` (its mermaid block only): the three plugins.

Out:
- herdr in the same diagrams: AR0703.
- umami's vision row, README Features line and example config: AR0836.

## Decisions

- 2026-12-22: Source: audit spec/quality/2026-12-22.md
- 2026-12-22: Source: F3 of AR0820
- 2026-12-25: Ticket approved by the owner: AR0854, the diagrams show marketing-meta, reels-editor and umami, budget $5.21; the owner: "AR-D913 yes" (AR-D913)
