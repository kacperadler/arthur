# AR0829 - Review 1

- Job: 2026-12-19-review-50074b28
- Branch: arthur/2026-12-19-worker-c05fa20e
- Commit reviewed: c412bc01c1b76dc8e103e3bd43267d3625e7c7ee
- Verdict: PASS

## Final message

No findings: the branch meets every Done means point of AR0829 and every risk you named, so it can merge as it is.

**Risk 1, the new test.** On the tip, `reel-loudness.test.ts` passes: the speech-like voice with pauses reads -14 LUFS with a true peak of -1.9 dB, and the steady tone reads -14 LUFS with -12.6 dB. With the base `reel-ffmpeg.ts` put back, the speech case fails at -18.3 LUFS (true peak -4.5 dB) and the steady case still passes at -14. The test is deterministic: it has no timing asserts or fixed waits, and writes only to temporary folders from the test kit.

**Risk 2, the sheet and the render.**
- The render's graph is still the sheet's own graph, with only the sound part changed; `reel-render.test.ts:142` asserts this against the sheet's real ffmpeg argv.
- The diff does not touch the key code. In the render tests, renders with the sheet's unchanged key succeed (exit 0).

**Risk 3, the docs.** `docs/commands/reel.md:128` describes the chain as built:
- First pass: `ebur128` measures the stereo mix over the film's length.
- Encode: `volume=<-14 - measured>dB`, then `alimiter=limit=0.631` (0.631 is -4.0 dBFS), then `loudnorm=I=-14:TP=-2`.

It does not claim two-pass `linear=true`. No `TP=-1.5` or old `loudnorm` wording is left outside the ticket folder.

**Hand mutations.** You asked me not to run `npm run mutate`, so I tried six mutations by hand. Each one fails `reel-loudness.test.ts` (1 of 2) and `reel-render.test.ts` (2 of 6):

| Mutation | Speech result |
|---|---|
| `alimiter` removed | -15.6 LUFS |
| `TP=-2` changed to `TP=-1.5` | true peak -1.4 dB |
| stereo `aformat` replaced by `anull` | -16.5 LUFS |
| gain fixed at `0dB` | -15.6 LUFS |
| limiter `limit=1` | -15.5 LUFS |
| limiter attack 5 / release 50 | -14.8 LUFS |

Each was restored with `git checkout --`, and `git status` is clean afterwards.

**Boundaries and structure.** No plugin or core imports change. `reel-ffmpeg.ts` is not listed as yellow, so it stays green. The budget raise from 836 to 843 is in the ticket's Decisions on main (82815e9b). The two new failure rows cover the measuring call failing and printing no loudness.

## Notes
- (risk) packages/reels-editor/src/reel-ffmpeg.ts:140: not checked on real speech. Every measurement is on voices made with ffmpeg; the worker reports that a click-train voice still lands near -15.4 to -15.8 LUFS. Re-render the first real reel to confirm the -15.3 LUFS case.
- (minor) packages/reels-editor/test/reel-loudness.test.ts:44: the `reel sheet` exit code is not checked, so a sheet failure would show only later as a failed render with an empty key.
- (minor) packages/reels-editor/test/reel-loudness.test.ts:12: the test skips only when ffmpeg is missing. An ffmpeg without libass or libx264 fails the test instead of skipping it.

## Checks (all on c412bc01)
- `npm run check`: tsc, exit 0, no errors.
- `node --import @arthur/core/testing --test test/structure.test.ts`: 20 pass, 0 fail.
- Each reels-editor test file run alone: all pass, none fail or skip.

  | File | Pass |
  |---|---|
  | reel-captions | 4 |
  | reel-command | 9 |
  | reel-ffmpeg | 9 |
  | reel-loudness | 2 |
  | reel-render | 6 |
  | reel-voice | 10 |
  | reel-zoom | 1 |
  | reels-editor | 4 |

- `reel-loudness.test.ts` against the base `reel-ffmpeg.ts`: 1 pass, 1 fail (speech at -18.3 LUFS, true peak -4.5 dB).
- Six hand mutations: all caught, as in the table above.
- Not run: `npm test` (the whole suite) and `npm run mutate`, as you asked.

PASS