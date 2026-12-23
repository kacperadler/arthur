# AR0839 - Chatterbox T2: reels-editor engine option, so arthur reel voice speaks with Chatterbox when the config says so

```json
{
  "id": "AR0839",
  "title": "Chatterbox T2: reels-editor engine option, so arthur reel voice speaks with Chatterbox when the config says so",
  "date": "2026-12-21",
  "machine": "local"
}
```

## Description

T2 of the Chatterbox plan (AR0837): `reels-editor` gets one option, `engine` (`piper` by default, or `chatterbox`), which `arthur reel voice` passes to `speak.say`, so the owner's reels speak in the voice he picked.

## Goal

T2 of the plan the owner approved, `spec/features/AR0837-plan-chatterbox-as-a-second-speak-voice-so-a-reel-speaks-polish-in-the-darkman/plan.md` at b872df50 (AR-D895): its "Tickets, in order" entry T2, its Approach and its Risks are this ticket's. Its open questions are settled by its recommendations: the engine is set in the config for every reel, reels-editor's line budget 843 to about 855.

- Kind: feat

## Done means

- `reelsEditor({ engine })`: `piper` by default, a wrong value refused at load.
- `arthur reel voice` asks speak with `{ language, engine: "chatterbox" }` only when the option says so.
- `voicePart(spec, engine)` adds `"chatterbox"` only for a voice from text when the engine is chatterbox: a Piper `words.json` is kept under `piper` and made again under `chatterbox`; a recording ignores the engine.
- `--ai` is printed for a Chatterbox voice, not for a recording.
- reels-editor's line budget raised from 843 to what it measures (about 855), recorded under Decisions; `packages/reels-editor/docs/reels-editor.md` and `docs/commands/reel.md` say a Chatterbox voice takes about 10 times its length on 4 cores and that `arthur reel voice` then runs with a bash `timeout` of 3600; `docs/plugin-api.md` and `arthur.config.example.ts` updated.
- `npm run check` and `npm test` pass.

## Scope

In: the files the plan's "Files" lists under T2.

Out:
- The speak engine itself: AR0838.
- The smoke run with the real model: the coordinator's, after the merge.
- Publishing a reel: marketing-meta.

## Decisions
- 2026-12-21: Ticket approved by the owner: AR0839, Chatterbox T2 of the AR0837 plan, budget $16.60, after AR0838 merges; the owner: "AR-D897 yes" (AR-D897)
- 2026-12-24: The line budget of reels-editor goes from 843 to 849 in `test/structure.test.ts`, as measured (the ticket estimated about 855): the `engine` option and the voice part that names it.

