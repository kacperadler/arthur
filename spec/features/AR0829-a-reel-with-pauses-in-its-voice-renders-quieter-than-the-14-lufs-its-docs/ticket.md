# AR0829 - A reel with pauses in its voice renders quieter than the -14 LUFS its docs promise

```json
{
  "id": "AR0829",
  "title": "A reel with pauses in its voice renders quieter than the -14 LUFS its docs promise",
  "date": "2026-12-19",
  "machine": "local"
}
```

## Description

`arthur reel render` promises a film at -14 LUFS, the loudness Instagram and Facebook play at, but the first real reel came out at -15.3 LUFS, about 1.3 dB quieter. A reel should end within half a decibel of -14 whatever its voice.

## Goal

Evidence (2026-12-19): `arthur reel render` of a 29 s reel with a spoken script, no music, printed `1080x1920, 29.17 s, 10.2 MiB, -15.3 LUFS`. `packages/reels-editor/docs/commands/reel.md`, "The render": "the whole brought to -14 LUFS, true peak -1.5 dB". AR0820 measured -14.1 LUFS only on a steady 30 s tone.

`packages/reels-editor/src/reel-ffmpeg.ts:134` normalises in one pass (`loudnorm=I=-14:TP=-1.5`), whose dynamic mode lands short of its target on speech with pauses. The usual cure is two passes: measure first (`loudnorm` with `print_format=json`), then apply with the measured values and `linear=true`; the worker picks, measured.

- Kind: fix

## Done means

- A test renders a reel whose voice is speech-like with pauses (a recording made in the test, such as tone bursts with silences between them) and reads the film's integrated loudness with `ebur128`: within -14 ± 0.5 LUFS, true peak at most -1.5 dB; it fails on main.
- The steady-voice case still lands within -14 ± 0.5.
- `packages/reels-editor/docs/commands/reel.md` describes the normalisation as built.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/reels-editor/src/reel-ffmpeg.ts`: the sound's normalisation.
- `packages/reels-editor/test/`: the test above.
- `packages/reels-editor/docs/commands/reel.md`: the render's sound line.

Out:
- The picture zoom (AR0828).

## Decisions

- 2026-12-19: Source: the first real reel's render on 2026-12-19, -15.3 LUFS
- 2026-12-19: Ticket approved by the owner: AR0829, a rendered reel at -14 LUFS, after AR0828; the owner: "AR-D886: approve" (AR-D886)
- 2026-12-19: reels-editor's line budget raised from 836 to 843 (+7): it was full after AR0828, and the sound's measuring pass and its reader are the change this ticket asks for
