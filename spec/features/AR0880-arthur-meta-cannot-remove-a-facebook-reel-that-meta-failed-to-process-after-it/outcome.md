# AR0880 - Outcome

- Merged: 2026-12-28, `2654e59d`
- Branch: arthur/2026-12-28-worker-8523eb7a
- Reviews: review-1.md PASS
- Cost: worker $2.67, reviews $1.20; review rounds 1

## What went in

- arthur.config.example.ts: the marketing-meta comment says `uploadUrl`'s path is the API version alone.
- packages/marketing-meta/docs/commands/meta.md: says what `delete` takes for a failed reel, where video ids are kept, and which failures keep the id.
- packages/marketing-meta/docs/marketing-meta.md: documents the `uploadUrl` path rule and its load refusal.
- packages/marketing-meta/src/drafts.ts: keeps and looks up each reel's video id under `reels/<project>/`.
- packages/marketing-meta/src/meta-delete.ts: deletes a reel by any video id kept for the project or held by a reel draft, and resets a draft that holds it.
- packages/marketing-meta/src/meta-facebook.ts: records the video id on a `failed` or `unknown` reel and names the `delete` command for a failed one.
- packages/marketing-meta/src/meta-options.ts: refuses an `uploadUrl` whose path is not the API version alone.
- packages/marketing-meta/src/meta-reel.ts: reports the video id as soon as Meta gives it, before the upload.
- packages/marketing-meta/test/marketing-meta.test.ts: tests the `uploadUrl` path refusal and the option table's own check.
- packages/marketing-meta/test/meta-reels.test.ts: tests deleting failed reels, ids surviving edit, drop and republish, and which ids `delete` refuses.
- spec/roadmap.md: entry 133 states the `uploadUrl` path rule.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2480/2553 passed.

## Left open

- Deferred (client summary): F1. a broken `draft.json` in the project now surfaces only after the reel is deleted
