# AR0886 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. Tests of other plugins also give fakes that end by themselves only 1 s

- Kind: test
- Found by: 2026-12-29-worker-1490ddbf (worker), 2026-12-29
- Where: `packages/speak/test/speak.test.ts:167`, `packages/listen/test/listen.test.ts:159`, `packages/video/test/video.test.ts:185` and `:221`, `packages/reels-editor/test/reel-ffmpeg.test.ts:258`, `reel-render.test.ts:270`, `reel-voice.test.ts:279`
- What: each sets `timeoutSeconds: 1` for a whole test, its runs that end by themselves included. Each test run 24 times at once on 2 CPUs at `7934097d` failed: speak 2, listen 5, video 4 and 4 (each output naming `timed out after 1 s`), reels-editor 15 (reel-ffmpeg), 18 (reel-render), 15 (reel-voice). Reel-ffmpeg's failure was read: `reel spec` refused with `ffprobe: timed out after 1 s`; the other two fail the same way at their setup step (exit 1, not 0), their text not read. `reel-command.test.ts:192` failed 0 of 24.
- Suggestion: as AR0886 did: only the run that hangs gets 1 s, the others a limit a busy machine does not reach. The plugins' source stays.
- Status: deferred (client summary)
