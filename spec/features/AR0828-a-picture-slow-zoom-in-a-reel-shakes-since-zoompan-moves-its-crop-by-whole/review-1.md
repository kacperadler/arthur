# AR0828 - Review 1

- Job: 2026-12-19-review-ca76b9c5
- Branch: arthur/2026-12-19-worker-8c113955
- Commit reviewed: 931ffba0b054ce1c20af4f89b4ebda7e9eeacc2c
- Verdict: PASS

## Final message

No blocking findings. The branch meets the ticket's Done means on the points you raised and on the ones I checked.

**Your three risks:**
1. **Sheet frames match the render.** Both still get the picture zoom from the one `film()` graph (`packages/reels-editor/src/reel-ffmpeg.ts:57`). The sheet takes the whole `[film]` output and picks frames with `select=eq(n,…)` (`reel-ffmpeg.ts:100`). It never seeks with `-ss`. Each perspective counts its own scene's frames (`in`, evaluated per frame) from that scene's first frame, so the sheet and the render compute the same frames.
2. **Render time.** The worker measured 31.7 s on main and 43.9 s on the branch (1.38x, limit 2x) and wrote it in the final message, as Done means asks. It was timed through the plugin's `reel sheet` and `reel render` with the real ffmpeg, because `arthur reel` is refused inside a job. I did not re-time it. The sheet going from 6.9 s to 24.3 s is already F1. No doc promises a sheet time: `reel.md` gives only the 600 s `timeoutSeconds` default, and line 134 now states the new times.
3. **The zoom test.** It asserts nothing about time and does no fixed waits. It only reads pixels from a deterministic ffmpeg render; on a loaded machine it just runs slower. `reel.md:111` matches what was built:
   - per-frame step of `0.1/frames`, reaching 110 % on the last frame;
   - `perspective` with cubic interpolation, evaluated each frame;
   - corners placed to a 256th of a pixel.

**Hand mutations of `reel-ffmpeg.ts:57`**, each run against `reel-zoom.test.ts` and restored with `git checkout -- <file>`:

| Mutation | Result |
|---|---|
| main's `zoompan` line put back | caught ("moves one way only", steps −0.22, −0.31, +1.72 …) |
| `eval=frame` → `eval=init` | caught (picture stays at 400.70 px) |
| `frames * 20` → `frames * 19` | caught (ends at 442.16 px, not 440) |
| `sense=destination` → `sense=source` | caught (zooms out) |
| `interpolation=cubic` → `linear` | survives the zoom test; the exact-string graph test in `reel-ffmpeg.test.ts:143` pins it (that test was not run on this mutant) |

`git status` was clean afterwards.

## Notes
- (minor) worker's final message: wrong failing assertion named. It says main's zoom failed at "each step within 0.5 px". In my run it fails first at "moves one way only". The point that the test fails on main still holds.
- (minor) packages/reels-editor/docs/commands/reel.md:134: old figure left in. The sentence keeps AR0820's "rendered in 30 s" and then adds "32 s with `zoompan`" for the same reel. Both are labelled with their tickets, but they read as two figures for one thing.
- (risk) packages/reels-editor/test/reel-zoom.test.ts:38: may break on another ffmpeg version. The 110 % check expects `in` to count from 1, as it does in ffmpeg 6.1.1 here. If a later ffmpeg counts from 0, every frame would be off by 0.67 px, more than the 0.5 px allowed. [INFERENCE: not checked against ffmpeg 7.]

## Checks (on 931ffba0, ffmpeg 6.1.1)
- `npm run check`: passed, tsc printed no errors.
- `node --import @arthur/core/testing --test packages/reels-editor/test/reel-zoom.test.ts packages/reels-editor/test/reel-ffmpeg.test.ts test/structure.test.ts`: 30 tests, 30 pass, 0 fail, 0 skipped. The zoom test ran and the `reels-editor` budget of 836 held. Line 57 is 159 characters, so it counts once.
- Five hand mutations: results above.
- Not run, on your instruction: `npm run mutate` and the full `npm test`. The worker's results for these (4/4 caught; 2186 pass, 0 fail) are not confirmed here.

PASS