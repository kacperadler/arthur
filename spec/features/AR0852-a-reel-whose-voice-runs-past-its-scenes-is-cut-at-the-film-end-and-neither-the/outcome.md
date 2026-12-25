# AR0852 - Outcome

- Merged: 2026-12-25, `6089226f`
- Branch: arthur/2026-12-25-worker-ec14ad44
- Reviews: review-1.md PASS
- Cost: worker $0.97, reviews $0.85; review rounds 1

## What went in

- packages/reels-editor/src/reel-ffmpeg.ts: `reel sheet` and `reel render` print one line when scenes that all give their seconds are shorter than the voice: seconds past the end, first word cut (or that none is), and what to do.
- packages/reels-editor/test/reel-ffmpeg.test.ts: tests the sheet's line, its frame and word boundaries, and the cases that print nothing.
- packages/reels-editor/test/reel-render.test.ts: tests the render's line, and no line when the voice ends with the scenes or a scene has no seconds.
- packages/reels-editor/docs/commands/reel.md: documents the line, when it prints and how to fix the reel.
- test/structure.test.ts: `reels-editor` line budget raised from 849 to 863.
- spec/features/AR0852-a-reel-whose-voice-runs-past-its-scenes-is-cut-at-the-film-end-and-neither-the/findings.md: F1, leftover frames dropped when several scenes have no seconds.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2376/2449 passed.

## Left open

- Deferred (client summary): F1. Scenes without seconds drop the share's odd frames, cutting the voice's end with no word
