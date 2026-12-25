# AR0852 - Review 1

- Job: 2026-12-25-review-ac934f0e
- Branch: arthur/2026-12-25-worker-ec14ad44
- Commit reviewed: e69a0747606756c8d8e8a2e5cfad57df8f84fd02
- Verdict: PASS

## Final message

No blocking findings. The branch meets every Done means point, except that my one full `npm test` run had one failure, in a file the diff does not touch; it passes alone.

- **Line:** `arthur reel sheet` and `arthur reel render` print the same line. It gives the seconds past the film's end, the first word cut and the next step.
- **Silent cases:** nothing is printed when the voice ends with the scenes, or when a scene has no `seconds`. Each case has a test for both commands.
- **Budget:** the `reels-editor` raise from 849 to 863 is in the ticket's Decisions as main holds it.
- **Size zones:** the size test lists no `reels-editor` file as yellow or red.
- **F1:** it describes `cuts` correctly, and the test it cites exists.

## Notes

- (minor) packages/reels-editor/docs/commands/reel.md:159: The coordinator's steps do not mention the new line. Step 3 sends the sheet and the voice with a fixed caption, so the owner hears of a cut only if the coordinator passes the line on.
- (minor) packages/reels-editor/docs/commands/reel.md:106: Ambiguous "its". "a longer voice is cut at its end" can read as the voice's own end; "at the film's end" would be exact.

## Checks

All ran on `e69a0747606756c8d8e8a2e5cfad57df8f84fd02`.

- **`npm run check && npm test`:** `tsc` printed no errors. `npm test` exited 1: 2449 tests, 2382 passed, 1 failed, 66 skipped.
  - The failure is in `packages/marketing-meta/test/meta-ads-watch.test.ts`, "start() reads the spend at once and each hour after...", which timed out ("waited 20 s for the next hour's read").
  - That file run alone gave 14 passed, 0 failed, so by `verify.md` it does not count against the branch. I did not get the worker's 0 failures in a full run.
- **`npm run mutate`:** 28 mutants, 28 caught, 0 survived.
- **Hand mutations:** 9 tried against `reel-ffmpeg.test.ts` and `reel-render.test.ts`, all caught; the unmutated run gave 17 passed, 0 failed.
  - Word boundary: `word.start` instead of `word.end`, and `>=` instead of `>`.
  - Frame count: `floor`, `ceil`, and `<` instead of `<=`.
  - Scenes without `seconds`: `every` instead of `some`, and the guard removed.
  - Output: the sheet's print removed, and the render's print removed.
- **Trial with real ffmpeg 6.1.1:** I ran the `reel` command on the fake host, with an 11.5 s tone and a hand-written `words.json`. Speak, listen and the `arthur` CLI were not exercised.
  - Two 4 s scenes: both commands printed `reel launch: the voice runs 3.5 s past the film's end at 8 s, cut from "trzy" on; ...`, and the film was 8 s.
  - One scene without `seconds`: the voice was kept, no line was printed, and the film was 11.5 s.
  - Scenes of 4 s and 7.5 s: the same result, 11.5 s with no line.
- **Help page:** `npx arthur reel --help` could not run here, because this checkout has no `arthur.config.ts`. I read `reel.md` directly.
- **Checkout:** clean after the throwaway edits, still at the reviewed commit.

PASS