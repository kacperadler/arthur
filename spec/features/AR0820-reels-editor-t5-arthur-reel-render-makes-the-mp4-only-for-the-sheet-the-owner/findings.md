# AR0820 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A voice longer than the scenes' own seconds is cut at the film's end without a word

- Kind: ux
- Found by: 2026-12-19-worker-c3c58a52 (worker), 2026-12-19
- Where: `packages/reels-editor/src/reel-ffmpeg.ts` (`cuts`, `reelSheet`, `reelRender`)
- What: the film lasts as long as its scenes (`cuts`); when every scene gives its own `seconds`, their sum may be shorter than `voice.wav`. The sheet shows only the frames of the scenes, so the owner does not see that the voice goes on, and the render's `-t <scenes' seconds>` cuts the voice mid-word at the film's end. docs/commands/reel.md, "The render", now says so.
- Suggestion: `arthur reel sheet` refuses (or prints one line) when the scenes' own seconds end before the voice's last word, naming both lengths; the render stays as it is.
- Status: deferred (client summary)

## F2. The printed `arthur meta draft new` line breaks on a path with a space

- Kind: fix
- Found by: 2026-12-19-worker-c3c58a52 (worker), 2026-12-19
- Where: `packages/reels-editor/src/reel-ffmpeg.ts` (`reelRender`, the last `console.log`)
- What: the line prints `--video <reel.mp4> --cover <cover.jpg>` unquoted. With Arthur's home under a folder holding a space or a `'`, the line as printed passes a broken path when the coordinator runs it. Today it is a line to read, since roadmap 133 is not built.
- Suggestion: quote each path for a POSIX shell (`'...'`, a `'` as `'\''`) once 133 makes the line runnable.
- Status: deferred (client summary)

## F3. The diagrams do not show the reels-editor plugin

- Kind: docs
- Found by: 2026-12-19-worker-c3c58a52 (worker), 2026-12-19
- Where: `arthur.mmd` (the media subgraph), `docs/architecture/core-and-plugins.mmd`, `docs/architecture/versions.mmd`, the README's mermaid block
- What: the plugin is built (AR0816 to AR0820) and in the README's Features and the vision's table, but no diagram has a node for it, nor its `speak.say` and `listen.transcribe` calls through the host.
- Suggestion: a `reels-editor` node beside `video` in `arthur.mmd` and `core-and-plugins.mmd`, with its two arrows to the host, and its name in `versions.mmd`'s later group; the README block may stay as it is (its media node lists the plugins that claim a channel's parts).
- Status: deferred (client summary)

## F4. renaming `reel.mp4` last is untested

- Kind: fix
- Found by: 2026-12-19-review-68bbbc86 (review), 2026-12-19
- Where: `packages/reels-editor/src/reel-ffmpeg.ts:151`
- What: Mutation M8, which renames it first (`[reel, cover, watch] : [reel, cover]`), passes both `reel-render.test.ts` and `reel-command.test.ts`. A test that makes the cover rename fail (`cover.jpg` turned into a folder) would catch it. Even in the current order, a failed `reel.mp4` rename leaves the new `cover.jpg` beside the old reel, so "the render before as they were" in `docs/commands/reel.md` is not exact for a failure at the rename step.
- Status: deferred (client summary)
