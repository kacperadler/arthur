# AR0829 - Outcome

- Merged: 2026-12-19, `aac0ed69`
- Branch: arthur/2026-12-19-worker-c05fa20e
- Reviews: review-1.md PASS
- Cost: worker $4.67, reviews $0.57; review rounds 1

## What went in

- packages/reels-editor/src/reel-ffmpeg.ts: `reelRender` measures the stereo mix with `ebur128` first, then encodes with `volume` to -14 LUFS, `alimiter` above -4 dBFS and `loudnorm=I=-14:TP=-2`. One reader closure reads both the measurement and the final loudness, and refuses when ebur128 prints none.
- packages/reels-editor/test/reel-loudness.test.ts: new. Renders a reel with real ffmpeg for a speech-like voice and for a steady tone, and checks -14 ± 0.5 LUFS and a true peak of at most -1.5 dB with `ebur128`.
- packages/reels-editor/test/reel-render.test.ts: the fake ffmpeg answers the measuring call (`lufs` file, `measure`/`unmeasured` modes). Pins the measuring argv, the new sound chain with and without music, and the gain from the measured value. Adds the measuring failure rows.
- packages/reels-editor/docs/commands/reel.md: "The render" describes the measure, gain, limiter and `loudnorm` as built, with AR0829's numbers. The no-loudness refusal now covers the measuring call too.
- packages/reels-editor/docs/reels-editor.md: the render's needed ffmpeg filters include `alimiter`.
- test/structure.test.ts: reels-editor line budget 836 → 843.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2183/2256 passed.

## Left open

- Deferred (client summary): F1. not checked on real speech
