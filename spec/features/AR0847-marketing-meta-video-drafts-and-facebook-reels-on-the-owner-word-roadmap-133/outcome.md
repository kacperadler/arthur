# AR0847 - Outcome

- Merged: 2026-12-26, `ac7392b6`
- Branch: arthur/2026-12-26-worker-bccdaf92
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $15.50, reviews $4.25; review rounds 2

## What went in

- README.md: the marketing-meta line names Facebook Reels, with Instagram Reels and Stories still to come.
- arthur.config.example.ts: the marketing-meta comment names `uploadUrl`, its default and `draft new --kind reel`.
- packages/marketing-meta/docs/commands/meta.md: documents reel drafts, `--ai`, the reel key, publish, schedule, unschedule, delete, the upload and the new refusals.
- packages/marketing-meta/docs/marketing-meta.md: documents entry 133, the `uploadUrl` option and its load refusal, and the owner's smoke run.
- packages/marketing-meta/src/draft-command.ts: `draft new`, `edit`, `show` and `drafts` handle a reel's video, cover, kind and AI mark.
- packages/marketing-meta/src/draft-video.ts: checks, keeps and hashes a reel's video, copies it aside for upload, and leaves no partial copy.
- packages/marketing-meta/src/drafts.ts: `draft.json` holds `kind` and `ai`, the key covers a reel's video and cover, and a failed write leaves no temporary file.
- packages/marketing-meta/src/graph-api.ts: the instance carries the upload host, and the masked failure line is exported.
- packages/marketing-meta/src/instagram-post.ts: refuses a reel, and marks an AI-made post's container `is_ai_generated`.
- packages/marketing-meta/src/marketing-meta.ts: reads the `uploadUrl` option into each instance.
- packages/marketing-meta/src/meta-command.ts: parses the flags that take no value, and lets a reel go without `--text-file`.
- packages/marketing-meta/src/meta-delete.ts: deletes a reel by the video id its draft holds, after checking it belongs to the project's Page.
- packages/marketing-meta/src/meta-facebook.ts: the Facebook side of publish and schedule, with the post id masked, and how a failed write is recorded.
- packages/marketing-meta/src/meta-options.ts: the `uploadUrl` option, checked like `apiUrl`.
- packages/marketing-meta/src/meta-reel.ts: the Reel's start, upload with one resume, finish, processing reads, masked link and owner check.
- packages/marketing-meta/src/meta-usage.ts: usage lines and flags for reel drafts.
- packages/marketing-meta/src/meta-writes.ts: publish, schedule and unschedule of a reel, with the 29-day window.
- packages/marketing-meta/src/rupload.ts: streams a video to the upload host, with a 15-minute limit, no redirects, and a refused request closed.
- packages/marketing-meta/test/draft-command.test.ts: the "nothing to change" line lists the new flags.
- packages/marketing-meta/test/fake-graph.ts: fake Reel start and finish, upload host, and video status, link and owner reads.
- packages/marketing-meta/test/fake-shapes.test.ts: holds the new fake routes to the recorded shapes.
- packages/marketing-meta/test/instagram-writes.test.ts: the test instance carries an upload host.
- packages/marketing-meta/test/marketing-meta-shapes.json: the shapes of the new routes, with their source pages and the date read.
- packages/marketing-meta/test/marketing-meta.test.ts: tests the `uploadUrl` check and the new option list.
- packages/marketing-meta/test/meta-ads-watch.test.ts: the test instances carry an upload host.
- packages/marketing-meta/test/meta-command.test.ts: the usage lines must name the reel flags.
- packages/marketing-meta/test/meta-reel-processing.test.ts: a reel still processing after 10 reads stays published and says so.
- packages/marketing-meta/test/meta-reels.test.ts: tests reel drafts and writes, refusals, upload failures, cleanup and token masking.
- packages/marketing-meta/test/meta-token.test.ts: the test instance carries an upload host.
- packages/orchestration/docs/commands/decision.md: an `unschedule` key can also name a reel's video id.
- packages/reels-editor/docs/commands/reel.md: the handoff line takes `--networks <nets>`, `facebook` for now, and no longer calls reels unbuilt.
- packages/reels-editor/src/reel-ffmpeg.ts: `arthur reel render` prints a handoff line that the meta command accepts.
- packages/reels-editor/test/reel-render.test.ts: pins the printed line with `--networks`.
- packages/speak/docs/speak.md: a reel marked `--ai` goes up as AI-made.
- spec/features/AR0847-marketing-meta-video-drafts-and-facebook-reels-on-the-owner-word-roadmap-133/findings.md: F1, a draft changed while it is being published.
- spec/vision.md: the marketing-meta row and the plugin order line say 133 is built.
- test/structure.test.ts: the line budgets are 3683 for marketing-meta and 864 for reels-editor.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2436/2509 passed.

## Left open

- Deferred (client summary): F1. A draft edited or dropped while it is being published is recorded published over the new content
- Deferred (client summary): F2. a reel that fails Meta's processing after the finish call loses its video id
