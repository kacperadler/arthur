# AR0818 - Outcome

- Merged: 2026-12-19, `ab8f87ae`
- Branch: arthur/2026-12-19-worker-c424415b
- Reviews: review-1.md PASS
- Cost: worker $7.47, reviews $0.80; review rounds 1

## What went in

- packages/reels-editor/src/reel-voice.ts: new; `arthur reel voice`: speak or the recording, `atempo` into `voice.wav`, ffprobe length against `maxSeconds`, listen's word times, the script aligned to them, `words.json` tagged with its voice part, and a current voice kept.
- packages/reels-editor/src/reel-command.ts: adds the `voice` verb (usage, word count, existence check, under the lock); `voicePart` now comes from reel-voice.ts.
- packages/reels-editor/src/reels-editor.ts: header comment names T3; the `maxSeconds` help text also covers the voice's length.
- packages/reels-editor/test/reel-voice.test.ts: new; fake nice, ffprobe and ffmpeg plus the test acting as speak and listen; tests the distance, every alignment case, speed scaling, maxSeconds edges, every refusal and "not enabled", the ffmpeg timeout and bare exit, the kept voice and each way it is made again.
- packages/reels-editor/test/reel-command.test.ts: usage line with `voice`; `voice` refused while the lock is held.
- packages/reels-editor/test/reels-editor.test.ts: `arthur reel voice` refused inside a job.
- packages/reels-editor/docs/commands/reel.md: usage, example, the `voice` verb, a "The voice" section (steps, alignment, `words.json`, keeping, each refusal) and the lock and no-reel lines.
- packages/reels-editor/docs/reels-editor.md: built so far includes T3; speak and listen needed through the host; `maxSeconds` and the ffmpeg line cover the voice.
- spec/features/AR0818-reels-editor-t3-arthur-reel-voice-makes-the-voice-and-aligns-the-script-words-to/findings.md: new, F1 (a reel's language does not reach speak).

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2158/2231 passed.

## Left open

- Deferred (client summary): F1. A reel's language does not reach speak: a Polish script without a Polish letter is spoken in English
- Deferred (client summary): F2. a run killed mid-way leaves `.voice.<pid>.wav`, and a failed `writeFileSync` leaves `.words.json.<pid>`
