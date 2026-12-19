# AR0820 - reels-editor T5: arthur reel render makes the MP4 only for the sheet the owner saw, and the docs

```json
{
  "id": "AR0820",
  "title": "reels-editor T5: arthur reel render makes the MP4 only for the sheet the owner saw, and the docs",
  "date": "2026-12-18"
}
```

## Description

T5 of the reels-editor plugin's plan (AR0815): `arthur reel render <name> --sheet <key>` renders the reel only for the sheet the owner saw, and hands it over for publishing (roadmap 133); the docs of the plugin..

## Goal

T5 of the plan the owner approved, `spec/features/AR0815-plan-a-reels-editor-plugin-that-makes-short-vertical-videos-from-a-script-with/plan.md` at 8855329d (AR-D872): its "Tickets, in order" entry T5, its Approach and its Risks are this ticket's. `arthur reel render <name> --sheet <key>` renders the reel only for the sheet the owner saw, and hands it over for publishing (roadmap 133); the docs of the plugin.

- Kind: feat

## Done means

- No key, or a key that no longer matches the inputs, refused before any ffmpeg call (`the reel changed since sheet <key>; make a new sheet`).
- `reel.mp4` 1080x1920 H.264 yuv420p CRF 16, 30 fps, AAC 48 kHz stereo, `+faststart`, loudness `loudnorm=I=-14:TP=-1.5`; `cover.jpg`; `watch.mp4` (720x1280 CRF 28) only when `reel.mp4` is over 20 MiB; the result checked by ffprobe and its loudness printed; the `arthur meta draft new --kind reel ...` line printed, with `--ai` only for a speak voice. Every ffmpeg call under `nice -n 10` with `timeoutSeconds`.
- Tests: stale or missing key refused before ffmpeg; `watch.mp4` at 20 MiB + 1 byte and not at exactly 20 MiB; `--ai` only for a speak voice; a failed render leaves the earlier `reel.mp4` whole. Smoke, by hand, once: a real 30 s reel on this server, its numbers in the result.
- Docs: `docs/reels-editor.md` and `docs/commands/reel.md` (the coordinator's steps and the borrowed rules, crediting the MIT studio github.com/MatSzyman/szyman-reel-studio, no file copied), a README Features line, a row in `spec/vision.md`'s plugin table, `arthur.config.example.ts`, and the "Asked by" cells of `speak.say` and `listen.transcribe` in docs/plugin-api.md.
- `npm run check` and `npm test` pass; CHANGELOG is written at the merge.

## Scope

In:
- `packages/reels-editor/src/reel-ffmpeg.ts`, `src/reel-command.ts` (`render`), both doc pages
- `README.md`, `spec/vision.md`, `arthur.config.example.ts`, `docs/plugin-api.md`

Out:
- The other parts of the plan: each is its own ticket (AR0816 to AR0820, in order).
- Publishing: roadmap 133 (marketing-meta).

## Decisions

- 2026-12-18: Source: T5 of the AR0815 plan (plan.md at 8855329d), approved by the owner (AR-D872).
- 2026-12-18: Ticket approved by the owner: AR0820, reels-editor T5 of the AR0815 plan, budget $16.60; the owner: "AR-D873 1, AR-D874 1, AR-D875 1, AR-D876 1, AR-D877 1" (AR-D877)
- 2026-12-19: Line budget raise: reels-editor 800 to 836 (+36) in test/structure.test.ts; T5 needed 78 lines with 42 left (AR0819 F3); no file past green (reel-voice.ts 176, reel-ffmpeg.ts 172).
