# AR0828 - Outcome

- Merged: 2026-12-19, `08388eca`
- Branch: arthur/2026-12-19-worker-8c113955
- Reviews: review-1.md PASS
- Cost: worker $3.86, reviews $0.49; review rounds 1

## What went in

- packages/reels-editor/src/reel-ffmpeg.ts: a picture's zoom to 110 % is ffmpeg's `perspective` (cubic, each frame, destination sense, `in/(frames*20)` per corner) in place of `zoompan`; `film`'s comment says why.
- packages/reels-editor/test/reel-zoom.test.ts: new; renders a 2 s picture scene through `film()` with the real ffmpeg and checks on both axes that the edge moves one way only, each move within 0.5 px of the one before, on the 110 % zoom curve; skips without ffmpeg.
- packages/reels-editor/test/reel-ffmpeg.test.ts: the graph test expects the `perspective` zoom.
- packages/reels-editor/docs/commands/reel.md: "The sheet" step 3 describes the zoom as built; "The render" gives the 30 s reel's measured render and sheet times with the gliding zoom against `zoompan`.
- spec/features/AR0828-a-picture-slow-zoom-in-a-reel-shakes-since-zoompan-moves-its-crop-by-whole/findings.md: new; F1 (the sheet's slowdown) and F2 (the ffmpeg test may skip on CI), both open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2181/2254 passed.

## Left open

- Deferred (client summary): F1. The sheet of a 30 s reel takes 24 s with the gliding zoom, against 7 s with zoompan
- Deferred (client summary): F2. The zoom test skips where ffmpeg is not on PATH, which may be CI
- Deferred (client summary): F3. may break on another ffmpeg version
