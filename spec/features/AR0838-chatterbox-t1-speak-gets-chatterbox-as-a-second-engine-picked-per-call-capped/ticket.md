# AR0838 - Chatterbox T1: speak gets Chatterbox as a second engine, picked per call, capped and checked by arthur doctor

```json
{
  "id": "AR0838",
  "title": "Chatterbox T1: speak gets Chatterbox as a second engine, picked per call, capped and checked by arthur doctor",
  "date": "2026-12-21",
  "machine": "local"
}
```

## Description

T1 of the Chatterbox plan (AR0837): the `speak` plugin gets Chatterbox, a local multilingual text-to-speech tool installed by hand on the machine, as a second engine a caller picks per call (`speak.say(text, { language, engine: "chatterbox" })`). With no engine named, Piper speaks exactly as today, so the voice reply to the owner's voice note and `arthur say` do not change.

## Goal

T1 of the plan the owner approved, `spec/features/AR0837-plan-chatterbox-as-a-second-speak-voice-so-a-reel-speaks-polish-in-the-darkman/plan.md` at b872df50 (AR-D895): its "Tickets, in order" entry T1, its Approach, its Not available directly (the recommended option of each: the 300-character split, the `systemd-run --scope` caps) and its Risks are this ticket's. Its open questions are settled by its recommendations: speak's line budget 259 to about 380, 4 cores, the clip the owner heard as the reference.

- Kind: feat

## Done means

- The `chatterbox` option (`python`, `reference`, `cpu` default 4, `memory` default `8G`, `timeoutSeconds` default 1800) and its checks: python or reference relative, `cpu` 0 or 1.5, `memory` not systemd syntax, `timeoutSeconds` 0 and an unknown key are refused at load.
- `speak.say`'s second argument is `{ language?, engine? }`; `engine` other than `piper` or `chatterbox`, an unknown key, `chatterbox` without the option, python not executable, a missing reference or no `systemd-run` are refused before anything runs, each naming why.
- The argv is `systemd-run --user --scope --quiet --collect -p CPUQuota=<cpu*100>% -p MemoryMax=<memory> -p MemorySwapMax=0 -- <python> -I -c <PROGRAM> <language> <reference> <wav> <cpu>`; the program runs offline (`HF_HUB_OFFLINE=1`), at nice 10, refuses to run without the watermarker, makes one `generate` per stdin line and joins them.
- The text is split into lines of at most 300 characters at sentence ends, else at the last space; the same ffmpeg step and the same queue as Piper follow.
- A python failure, a hang past `timeoutSeconds` and a kill each give their line (`chatterbox: ...`) and leave no WAV or OGG.
- The doctor line `chatterbox`, only when the option is given, not critical: `ok (<versions>)` or the first thing missing with its fix (setuptools 81 or later, no chatterbox-tts, no cached model, no reference, no systemd-run).
- Tests against the fake host with fake `systemd-run`, `python` and `ffmpeg` on PATH, as `packages/speak/test/speak.test.ts` fakes Piper; the existing Piper tests unchanged.
- speak's line budget raised from 259 to what it measures (about 380), recorded under Decisions; the shape change of `speak.say` in `docs/plugin-api.md`; `packages/speak/docs/speak.md`, the speak row of `spec/vision.md`, `README.md` and a commented block in `arthur.config.example.ts` updated.
- `npm run check` and `npm test` pass.

## Scope

In: the files the plan's "Files" lists under T1.

Out:
- reels-editor's `engine` option: AR0839.
- Installing Chatterbox or its model: done by hand on the machine; the plugin never downloads.
- Running the real model in a test.

## Decisions
- 2026-12-21: Ticket approved by the owner: AR0838, Chatterbox T1 of the AR0837 plan, budget $16.60, after the usage reset; the owner: "AR-D896 yes" (AR-D896)

- 2026-12-23: Line budget: speak's line budget in test/structure.test.ts rises by 212, from 259 to 471, as measured; the plan estimated about 380. The runner is 61 lines; the options, refusals and doctor check with its two Python programs are the rest.
- 2026-12-23: speak.say takes (text, { language?, engine? }) in place of (text, { language? }); engine is piper (default) or chatterbox (docs/plugin-api.md, "Changes since entry 51").
- 2026-12-23: Merge AR0838 (Chatterbox as a second voice engine for speak); the owner: "AR-D923 yes, merge it." (AR-D923)
