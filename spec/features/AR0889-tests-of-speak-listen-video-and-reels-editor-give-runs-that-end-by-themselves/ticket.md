# AR0889 - Tests of speak, listen, video and reels-editor give runs that end by themselves only 1 s, so they fail on a busy machine

```json
{
  "id": "AR0889",
  "title": "Tests of speak, listen, video and reels-editor give runs that end by themselves only 1 s, so they fail on a busy machine",
  "date": "2026-12-29"
}
```

## Description

Seven tests of speak, listen, video and reels-editor set a limit of 1 s for every run in them, also for the fakes that end by themselves. On a busy machine such a fake takes longer than 1 s and the test fails, though nothing is wrong. AR0886 fixed the same fault in the Chatterbox test; this ticket does it for the other seven.

## Goal

A merge's `npm test` on main no longer fails because the server is busy. A failure costs a second full test run, or an undone merge.

- Kind: test

Evidence (F1 of AR0886, 2026-12-29, each test run 24 times at once on 2 CPUs at `7934097d`):

- speak failed 2 of 24, listen 5, video 4 and 4, each naming `timed out after 1 s`; reels-editor 15 (`reel-ffmpeg`), 18 (`reel-render`) and 15 (`reel-voice`).
- `packages/speak/test/speak.test.ts:167`, `packages/listen/test/listen.test.ts:159`, `packages/video/test/video.test.ts:185` and `:221`, `packages/reels-editor/test/reel-ffmpeg.test.ts:258`, `reel-render.test.ts:270`, `reel-voice.test.ts:279`: `timeoutSeconds: 1` for the whole test.
- On 2026-12-28 the first `npm test` of a merge failed on `reel-render.test.ts` with `ffmpeg: timed out after 1 s`, and passed on the second run.

## Done means

- In each of the seven tests only the run that hangs on purpose gets 1 s; the runs that end by themselves get a limit a busy machine does not reach, as AR0886 did.
- Each still fails when the timeout it tests is removed from the plugin.
- The measurement above repeated on the branch, 24 runs at once on 2 CPUs: no failure that names `timed out after 1 s`. The counts go in the final message.
- `npm run check` and `npm test` pass.

## Scope

In:
- `packages/speak/test/speak.test.ts`, `packages/listen/test/listen.test.ts`, `packages/video/test/video.test.ts`, `packages/reels-editor/test/reel-ffmpeg.test.ts`, `reel-render.test.ts`, `reel-voice.test.ts`.

Out:
- The plugins' source, and `reel-command.test.ts:192`, which failed 0 of 24.

## Decisions

- 2026-12-29: Source: F1 of AR0886
- 2026-12-29: Ticket approved by the owner: AR0889, seven tests with a 1 s limit stop failing on a busy server, budget $4.53; the owner: "AR-D960 AR-D961 AR-D962 AR-D963 AR-D964 AR-D965 AR-D966 AR-D967 AR-D968 AR-D969 AR-D970 AR-D971 AR-D972 yes" (AR-D965)
