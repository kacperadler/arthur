# AR0818 - reels-editor T3: arthur reel voice makes the voice and aligns the script words to it

```json
{
  "id": "AR0818",
  "title": "reels-editor T3: arthur reel voice makes the voice and aligns the script words to it",
  "date": "2026-12-18"
}
```

## Description

T3 of the reels-editor plugin's plan (AR0815): `arthur reel voice <name>` makes the reel's voice: speak's `speak.say` (through `collect`) or the spec's recording, `atempo` for the speed into `voice.wav`, then T1's `listen.transcribe(..., { words: true, language })`, and aligns the script's words to the heard words, so the captions keep the script's words with the voice's times..

## Goal

T3 of the plan the owner approved, `spec/features/AR0815-plan-a-reels-editor-plugin-that-makes-short-vertical-videos-from-a-script-with/plan.md` at 8855329d (AR-D872): its "Tickets, in order" entry T3, its Approach and its Risks are this ticket's. `arthur reel voice <name>` makes the reel's voice: speak's `speak.say` (through `collect`) or the spec's recording, `atempo` for the speed into `voice.wav`, then T1's `listen.transcribe(..., { words: true, language })`, and aligns the script's words to the heard words, so the captions keep the script's words with the voice's times.

- Kind: feat

## Done means

- `voice.wav` and `words.json` (temporary name, then rename); the script's words aligned to the heard words by edit distance on normalised words, a word with no match timed between its neighbours; a voice over `maxSeconds` refused; the length and `word@seconds` printed.
- Tests: identical words, the planner's measured mishearing ("light up word" heard as "lie upward"), a dropped word, an added filler, no speech, a recording without text (the heard words used); speed scales the times; speak's or listen's refusal and "not enabled" passed through; an unchanged voice never calls speak again.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/reels-editor/src/reel-voice.ts` and its tests
- `packages/reels-editor/src/reel-command.ts` (`voice`)

Out:
- The other parts of the plan: each is its own ticket (AR0816 to AR0820, in order).
- Publishing: roadmap 133 (marketing-meta).

## Decisions

- 2026-12-18: Source: T3 of the AR0815 plan (plan.md at 8855329d), approved by the owner (AR-D872).
- 2026-12-18: Ticket approved by the owner: AR0818, reels-editor T3 of the AR0815 plan, budget $16.60; the owner: "AR-D873 1, AR-D874 1, AR-D875 1, AR-D876 1, AR-D877 1" (AR-D875)
