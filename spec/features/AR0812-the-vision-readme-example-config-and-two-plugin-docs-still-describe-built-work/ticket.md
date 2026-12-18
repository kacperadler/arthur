# AR0812 - The vision, README, example config and two plugin docs still describe built work as still to come

```json
{
  "id": "AR0812",
  "title": "The vision, README, example config and two plugin docs still describe built work as still to come",
  "date": "2026-12-18"
}
```

## Description

The vision, the README, the example config and the marketing-meta and resources docs still call merged work future work (Instagram writes, the ad campaigns, the ads reads) and name one call wrong. This ticket brings each line to what is built.

## Goal

Every role ranks work against the vision, and here it calls merged work future work.

Evidence:
- `spec/vision.md:78`: "Instagram's writes come with roadmap 124" (AR0782 merged) and "the campaigns later (126 to 129)" (126 merged in AR0784); `:78` and `:98` say "roadmap 122 to 129", without the planned 133 to 135 (AR0791).
- `README.md:49`: "ads with 125 to 129".
- `arthur.config.example.ts:319-320`: the stats and ads reads "come with roadmap 125", which is built.
- `packages/marketing-meta/docs/marketing-meta.md:58`: "The campaign commands come with entry 126".
- `packages/resources/docs/resources.md:74`: says alerts go through `collect("channel.alert", text)`; `disk-watch.ts` calls `host.collectEach("channel.alert", text)`.

- Kind: docs

## Done means

- `spec/vision.md`'s marketing-meta row and `:98` say 122 to 126 built, 127 to 129 and 133 to 135 to come.
- `README.md:49`, `arthur.config.example.ts:319-320` and `marketing-meta.md:58` say what is built.
- `resources.md:74` names `collectEach`.
- `npm run check` and `npm test` pass.

## Scope

In:
- `spec/vision.md`, `README.md`, `arthur.config.example.ts`, `packages/marketing-meta/docs/marketing-meta.md`, `packages/resources/docs/resources.md`.

Out:
- Meta's 50 or 100 posts a day limit (AR0782 F2): the code reads `quota_total` from Meta.

## Decisions

- 2026-12-18: Source: audit spec/quality/2026-12-18.md
- 2026-12-18: Source: F1 of AR0782
- 2026-12-18: Source: F4 of AR0782
- 2026-12-18: Source: F1 of AR0784
- 2026-12-18: Source: F1 of AR0791
- 2026-12-18: Source: F1 of AR0805
- 2026-12-18: AR0812 approved, budget $5.21; the owner: "AR-D866: approve" (AR-D866)
