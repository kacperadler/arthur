# AR0838 - Outcome

- Merged: 2026-12-23, `559d4fd7`
- Branch: arthur/2026-12-23-worker-be764015
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $7.53, reviews $2.55; review rounds 2

## What went in

- README.md: the speak line names Chatterbox as a second engine a plugin may ask for.
- arthur.config.example.ts: a commented `chatterbox` block inside `speak({ ... })`.
- arthur.mmd: the speak node says Chatterbox when asked.
- docs/architecture/core-and-plugins.mmd: the speak node says Piper or Chatterbox.
- docs/plugin-api.md: the `speak.say` row and an AR0838 entry under "Changes since entry 51".
- packages/speak/docs/commands/say.md: says `arthur say` is always Piper.
- packages/speak/docs/speak.md: documents the option, the engine argument, refusals, install, cost, watermark, AI label and doctor line.
- packages/speak/src/chatterbox.ts: new; the Python program, the 300-character split that never parts an emoji, the capped `systemd-run` call and its error lines.
- packages/speak/src/say.ts: picks Piper or Chatterbox per text, with the same queue and ffmpeg step.
- packages/speak/src/speak-options.ts: the `chatterbox` option, its defaults and load-time checks.
- packages/speak/src/speak-tools.ts: Chatterbox's missing-dependency checks and its `arthur doctor` line.
- packages/speak/src/speak.ts: `speak.say` accepts `{ language?, engine? }`.
- packages/speak/test/chatterbox.test.ts: new; tests with fake tools, and the two Python programs over stub modules.
- packages/speak/test/speak.test.ts: expects the new option and refusal messages.
- spec/features/AR0838-chatterbox-t1-speak-gets-chatterbox-as-a-second-engine-picked-per-call-capped/findings.md: new; F1 and F2.
- spec/vision.md: the speak row names Chatterbox.
- test/structure.test.ts: speak's line budget is 471.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2281/2354 passed.

## Left open

- Deferred (client summary): F1. A Chatterbox run outlives its caller, with no time limit
- Deferred (client summary): F2. A mutation run can leave a file in the checkout, written by speak's fake piper
