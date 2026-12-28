# AR0842 - Outcome

- Merged: 2026-12-28, `92259257`
- Branch: arthur/2026-12-28-worker-042f8d9a
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $2.29, reviews $1.32; review rounds 2

## What went in

- packages/orchestration/src/voice-reply.ts: a reply's voice note is asked from `speak.say` with `{ language: "en" }`.
- packages/orchestration/test/voice-reply.test.ts: tests that a reply quoting a Polish phrase is asked in English.
- packages/orchestration/docs/commands/coordinator.md: says a reply's voice note is always spoken in English.
- packages/speak/docs/speak.md: says the same; without an `en` voice every reply to a voice note goes as text alone; documents the `voice pl` cost and the missing `voice en` doctor line.
- packages/speak/src/speak-tools.ts: `arthur doctor` reports a `voices` without `en` as missing, and a missing `voice pl` costs only Polish texts in `arthur say` and Piper reels.
- packages/speak/test/speak.test.ts: tests the new doctor lines and costs, and that a reply quoting Polish needs no `pl` voice.
- arthur.config.example.ts: the speak comment says a reply's voice note is always English and needs no `pl` voice.
- docs/plugin-api.md: the `speak.say` row says orchestration passes `{ language: "en" }`.
- spec/features/AR0842-a-voice-reply-that-quotes-a-polish-word-is-spoken-whole-in-the-polish-voice/findings.md: new, holds F1 and F2.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2474/2547 passed.

## Left open

- Deferred (client summary): F1. The vision's speak row reads as if a reply's voice note followed its language
- Deferred (client summary): F2. A Chatterbox failure test times out on a loaded machine
