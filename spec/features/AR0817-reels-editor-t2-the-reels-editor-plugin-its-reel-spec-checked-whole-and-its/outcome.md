# AR0817 - Outcome

- Merged: 2026-12-19, `4e3f832a`
- Branch: arthur/2026-12-18-worker-60c80bd6
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $6.99, reviews $1.49; review rounds 2

## What went in

- packages/reels-editor/package.json: the `@arthur/reels-editor` package, with no dependencies; it exports the plugin and its options file.
- packages/reels-editor/src/reels-editor.ts: the plugin, its option table (`font`, `maxSeconds`, `timeoutSeconds`), summary and tools; it registers `arthur reel` and gives the doctor lines.
- packages/reels-editor/src/reel-spec.ts: checks the whole spec (each problem on its own line); runs ffprobe on a copy under `nice` with `timeoutSeconds`; keeps copies under hash names; writes `spec.json` last; reads it back, accepting only copies in the reel's folder.
- packages/reels-editor/src/reel-command.ts: `arthur reel spec|list|show|drop` under the one-reel lock. It removes a changed voice before the new `spec.json` lands, and drops a folder a crash left behind. Registered without `inJob`.
- packages/reels-editor/src/reel-tools.ts: doctor lines `ffmpeg` (ffmpeg, ffprobe, the `ass` filter) and `font` (`fc-list : family`), none critical.
- packages/reels-editor/test/reels-editor.test.ts: the options, the doctor lines with fake tools, and the real CLI refusing `arthur reel` inside a job and applying the config's options outside one.
- packages/reels-editor/docs/reels-editor.md: what the plugin does so far, its options, and what it needs.
- packages/reels-editor/docs/commands/reel.md: the `arthur reel --help` page: usage, the spec, the copies, the voice rule, drop, and every refusal with its real message.
- test/structure.test.ts: `"reels-editor": 800` in BUDGETS.
- test/option-tables.test.ts: reels-editor added to PLUGINS and TOOLS (`ffmpeg`).
- package-lock.json: `@arthur/reels-editor` as a workspace package.
- spec/features/AR0817-reels-editor-t2-the-reels-editor-plugin-its-reel-spec-checked-whole-and-its/findings.md: F1, `arthur plugin new` missing because the config has no develop plugin.
- packages/reels-editor/test/reel-command.test.ts: not described

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2149/2222 passed.

## Left open

- Deferred (client summary): F1. `arthur plugin new` does not exist on this server: the develop plugin is not in arthur.config.ts
