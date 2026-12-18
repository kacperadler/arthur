# AR0816 - reels-editor T1: listen.transcribe gives each word its time, for captions that follow the voice

```json
{
  "id": "AR0816",
  "title": "reels-editor T1: listen.transcribe gives each word its time, for captions that follow the voice",
  "date": "2026-12-18"
}
```

## Description

T1 of the reels-editor plugin's plan (AR0815): listen.transcribe answers segments only (packages/listen/src/transcribe.ts); captions that light up word by word need each word's time.

## Goal

T1 of the plan the owner approved, `spec/features/AR0815-plan-a-reels-editor-plugin-that-makes-short-vertical-videos-from-a-script-with/plan.md` at 8855329d (AR-D872): its "Tickets, in order" entry T1, its Approach and its Risks are this ticket's. listen.transcribe answers segments only (packages/listen/src/transcribe.ts); captions that light up word by word need each word's time. T1 adds an optional second argument `{ words?: boolean, language?: string }`: with `words: true` whisper-cli runs with `-ml 1 -sow` (measured by the planner: one segment per word, in the line shape listen already parses). A call without it keeps today's argv, so the video plugin and `arthur transcribe` do not change.

- Kind: feat

## Done means

- `listen.transcribe(path, { words: true })` gives one segment per word; `language` overrides the option for that call and reaches `-l`.
- A call with no second argument runs the same argv as on main (test).
- Tests against a fake `whisper-cli`: `-ml 1 -sow` only with `words: true`; per-word segments parsed; a bad second argument (not an object, `words` not a boolean, a bad language) rejects naming it; the queue order kept.
- The provided name's shape change recorded in this ticket's Decisions, in docs/plugin-api.md's row and its "Changes since entry 51"; `packages/listen/docs/listen.md` updated; listen's line budget raised from 262 by about 15, recorded in Decisions.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/listen/src/transcribe.ts`, `packages/listen/src/listen.ts`
- `packages/listen/docs/listen.md`, `packages/listen/test/listen.test.ts`
- `docs/plugin-api.md`
- `test/structure.test.ts` (listen's budget)

Out:
- The other parts of the plan: each is its own ticket (AR0816 to AR0820, in order).
- Publishing: roadmap 133 (marketing-meta).

## Decisions

- 2026-12-18: Source: T1 of the AR0815 plan (plan.md at 8855329d), approved by the owner (AR-D872).
- 2026-12-18: Ticket approved by the owner: AR0816, reels-editor T1 of the AR0815 plan, budget $16.60; the owner: "AR-D873 1, AR-D874 1, AR-D875 1, AR-D876 1, AR-D877 1" (AR-D873)
- 2026-12-18: The provided name listen.transcribe changes shape, as the plan T1 names (plugin-api.md, "Changes since entry 51"): an optional second argument { words?, language? }; words: true adds whisper-cli -ml 1 -sow, one segment per word; language takes the place of listen option for that call, checked by the option own check; any other value, or an unknown key, rejects naming it before the queue. A call without it keeps today argv.
- 2026-12-18: Line budget: listen line budget rises by 16, from 262 to 278, for the second argument check in listen.ts and the flags in transcribe.ts (the plan said about 15).
