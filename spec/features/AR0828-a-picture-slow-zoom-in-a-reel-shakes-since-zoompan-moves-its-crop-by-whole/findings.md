# AR0828 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. The sheet of a 30 s reel takes 24 s with the gliding zoom, against 7 s with zoompan

- Kind: perf
- Found by: 2026-12-19-worker-8c113955 (worker), 2026-12-19
- Where: `packages/reels-editor/src/reel-ffmpeg.ts:57`
- What: `perspective` with `eval=frame` computes its map of the whole 1080x1920 frame again for each frame, and the sheet runs the film's graph up to its last key frame without encoding, so the zoom's cost shows there most. Measured on this server (2 CPUs) with a 30 s reel of two pictures, a clip, a 30 s tone and music, through the plugin's own `reel sheet` and `reel render`: the sheet 6.9 s on main, 24.3 s with this branch; the render 31.7 s on main, 43.9 s with it. With an earlier form of the same zoom, `interpolation=linear` took 16.7 s for the sheet and 37.4 s for the render, against 25.5 s and 47.7 s for cubic; in a first, x-only version of the zoom test its edge stepped 0.62 to 0.71 px a frame, as smoothly as cubic's, for a slightly softer picture [INFERENCE: softer, not looked at].
- Suggestion: if the owner finds the sheet's wait too long, switch to `interpolation=linear`, or make the sheet pick its key frames from frames rendered once; the render's time stays within the ticket's limit either way.
- Status: deferred (client summary)

## F2. The zoom test skips where ffmpeg is not on PATH, which may be CI

- Kind: ci
- Found by: 2026-12-19-worker-8c113955 (worker), 2026-12-19
- Where: `packages/reels-editor/test/reel-zoom.test.ts:13`, `.github/workflows/ci.yml`
- What: the test runs the real ffmpeg and skips without it. Whether GitHub's ubuntu-24.04 runner has ffmpeg was not checked [INFERENCE: it may not], so CI may never run it; this server runs it.
- Suggestion: install ffmpeg in `ci.yml` (`sudo apt-get install -y ffmpeg`) before `npm test`.
- Status: deferred (client summary)

## F3. may break on another ffmpeg version

- Kind: fix
- Found by: 2026-12-19-review-ca76b9c5 (review), 2026-12-19
- Where: `packages/reels-editor/test/reel-zoom.test.ts:38`
- What: The 110 % check expects `in` to count from 1, as it does in ffmpeg 6.1.1 here. If a later ffmpeg counts from 0, every frame would be off by 0.67 px, more than the 0.5 px allowed. [INFERENCE: not checked against ffmpeg 7.]
- Status: deferred (client summary)
