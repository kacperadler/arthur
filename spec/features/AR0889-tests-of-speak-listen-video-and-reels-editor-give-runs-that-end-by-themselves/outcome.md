# AR0889 - Outcome

- Merged: 2026-12-29, `aa803b55`
- Branch: arthur/2026-12-29-worker-cf9c4ca4
- Reviews: review-1.md PASS
- Cost: worker $1.93, reviews $1.16; review rounds 1

## What went in

- packages/speak/test/speak.test.ts: only a piper or ffmpeg run that hangs on purpose gets the test's 1 s; every run must ask for `timeoutSeconds`
- packages/listen/test/listen.test.ts: only an ffmpeg or whisper-cli run that hangs on purpose gets the test's 1 s; every run must ask for `timeoutSeconds`
- packages/video/test/video.test.ts: only the probe, frames or sound step that hangs on purpose gets the test's 1 s; every step must ask for `timeoutSeconds`
- packages/reels-editor/test/reel-ffmpeg.test.ts: only the hanging sheet run gets 1 s; the fake `nice` becomes the tool, so the timeout's kill leaves no orphan
- packages/reels-editor/test/reel-render.test.ts: only the hanging encode gets 1 s; the fake `nice` becomes the tool, so the timeout's kill leaves no orphan
- packages/reels-editor/test/reel-voice.test.ts: only the hanging ffmpeg run gets 1 s; the fake `nice` becomes the tool, so the timeout's kill leaves no orphan

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2495/2568 passed.

## Left open

- Findings: none; no findings.md on this ticket.
