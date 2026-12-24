# AR0839 - Outcome

- Merged: 2026-12-24, `df086bd5`
- Branch: arthur/2026-12-24-worker-f000fc87
- Reviews: review-1.md PASS
- Cost: worker $1.15, reviews $1.12; review rounds 1

## What went in

- `packages/reels-editor/src/reels-editor.ts`: adds the `engine` option, `piper` by default, `chatterbox` allowed, anything else refused at load.
- `packages/reels-editor/src/reel-voice.ts`: `voicePart(spec, engine)` marks a Chatterbox voice from text, and `speak.say` gets `engine: "chatterbox"` when the option says so.
- `packages/reels-editor/src/reel-ffmpeg.ts`: `sheet` and `render` accept only a voice made for the current engine.
- `packages/reels-editor/src/reel-command.ts`: passes the engine to `voicePart` when `spec` replaces a reel.
- `packages/reels-editor/test/reel-voice.test.ts`: tests what speak is asked, remaking and keeping voices across engine changes, recordings, and `sheet` refusing the other engine's voice.
- `packages/reels-editor/test/reel-render.test.ts`: tests `--ai` with both engines, and not for recordings.
- `packages/reels-editor/test/reels-editor.test.ts`: tests the engine default, allowed values, refusals and the updated option list.
- `packages/reels-editor/test/reel-ffmpeg.test.ts`: passes the engine to `voicePart`.
- `packages/reels-editor/test/reel-loudness.test.ts`: passes the engine to `voicePart`.
- `packages/reels-editor/docs/reels-editor.md`: documents the `engine` option, its refusal, what speak needs, the 10x cost and the 3600 timeout.
- `packages/reels-editor/docs/commands/reel.md`: "The voice", the render refusals and the coordinator's steps cover the engine, its cost and the 3600 timeout.
- `docs/plugin-api.md`: the `speak.say` row says when reels-editor asks for Chatterbox.
- `arthur.config.example.ts`: `reelsEditor` shows `engine: "piper"` and what `chatterbox` needs.
- `test/structure.test.ts`: reels-editor's line budget is 849.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2283/2356 passed.

## Left open

- Findings: none; no findings.md on this ticket.
