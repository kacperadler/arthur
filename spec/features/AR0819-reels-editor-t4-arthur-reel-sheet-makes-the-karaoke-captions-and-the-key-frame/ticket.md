# AR0819 - reels-editor T4: arthur reel sheet makes the karaoke captions and the key-frame sheet the owner sees first

```json
{
  "id": "AR0819",
  "title": "reels-editor T4: arthur reel sheet makes the karaoke captions and the key-frame sheet the owner sees first",
  "date": "2026-12-18"
}
```

## Description

T4 of the reels-editor plugin's plan (AR0815): `arthur reel sheet <name>` builds the karaoke captions and the ffmpeg graph, and writes the key-frame sheet the owner sees before any render, with a key that pins the render to what he saw..

## Goal

T4 of the plan the owner approved, `spec/features/AR0815-plan-a-reels-editor-plugin-that-makes-short-vertical-videos-from-a-script-with/plan.md` at 8855329d (AR-D872): its "Tickets, in order" entry T4, its Approach and its Risks are this ticket's. `arthur reel sheet <name>` builds the karaoke captions and the ffmpeg graph, and writes the key-frame sheet the owner sees before any render, with a key that pins the render to what he saw.

- Kind: feat

## Done means

- Refused without a current voice. `captions.ass`: at most 3 words and 18 characters per chunk, a break at a sentence end or a pause over 0.3 s, `\k` fill in the accent colour, margins 130/130, titles in a top style, `{ } \` stripped, Polish letters kept.
- The graph: pictures cover-scaled with a slow zoom, clips cover-scaled, cropped, 30 fps, trimmed, their audio dropped; concat; `ass`. Key frames at each scene's middle and each cut, at most 12, 324x576, labelled with their time, 6 per row, into `sheet.jpg`; prints the paths and the key (12 hex of sha256 over the spec, media, voice and words).
- Tests: chunk limits (exactly 3 words / 18 characters against 19; a 0.3 s against a 0.31 s pause); frame times chosen and capped at 12; filter-path escaping for a home holding `'`, `:`, `,` and a space; an ffmpeg failure or timeout leaves no half-written sheet; the key stable on a repeat and changed by any input.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/reels-editor/src/reel-captions.ts`, `src/reel-ffmpeg.ts` and their tests
- `packages/reels-editor/src/reel-command.ts` (`sheet`)

Out:
- The other parts of the plan: each is its own ticket (AR0816 to AR0820, in order).
- Publishing: roadmap 133 (marketing-meta).

## Decisions

- 2026-12-18: Source: T4 of the AR0815 plan (plan.md at 8855329d), approved by the owner (AR-D872).
- 2026-12-18: Ticket approved by the owner: AR0819, reels-editor T4 of the AR0815 plan, budget $16.60; the owner: "AR-D873 1, AR-D874 1, AR-D875 1, AR-D876 1, AR-D877 1" (AR-D876)
