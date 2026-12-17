# AR0791 - Plan

- Job: 2026-12-14-plan-32b0ee2e
- Planned at: 07f47a18d78161ed7223566acf802394dd65d23b

## Approach

### What it adds

Three new roadmap entries, 133 to 135, extend `marketing-meta` (at 122 to 124 today: photo posts, text and one JPEG) so a draft can hold a video and go out as a Facebook Reel, an Instagram Reel, a Facebook Page Story or an Instagram Story - each write, as in 123, only on the owner's recorded `outside` decision whose key hashes the exact content. The worker of this ticket writes only `spec/roadmap.md`; the code comes in the entries' own tickets, after 124 (AR0782, planned, unbuilt) which the new entries reuse. Where Meta's API has no direct way (scheduling of Stories and Instagram Reels, a Facebook Reel cover, the Instagram Story picture URL), the plan follows the recommended options under Not available directly.

### Meta's side, from the v27.0 documentation read today (2026-12-14)

**Facebook Reels** - [Reels Publishing API](https://developers.facebook.com/docs/video-api/guides/reels-publishing/):
- Three phases on `POST /{page}/video_reels`: `upload_phase=start` answers `video_id` and an upload URL; the bytes go to `rupload.facebook.com/video-upload/v27.0/{video_id}` as `application/octet-stream` with headers `Authorization: OAuth <token>`, `offset: 0`, `file_size`; `upload_phase=finish` with `video_state=PUBLISHED` or `SCHEDULED`, `description` (hashtags allowed) publishes or schedules.
- Scheduling is Meta's own: `scheduled_publish_time`, more than 10 minutes ahead and **within 29 days** (one day short of 123's 30-day window; the reel check narrows to 29).
- Upload progress and failures read from `GET /{video_id}?fields=status` (`uploading_phase.bytes_transfered` resumes an interrupted upload; `processing_phase.error.message` carries Meta's line, e.g. "Resolution too low"); documented error codes 1363040 (aspect), 1363127 (resolution), 1363128 (duration), 1363129 (frame rate).
- Rate limit: 30 API-published reels per Page per rolling 24 h.
- Permissions: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts` - all already in the plugin's `PERMISSIONS` (`graph-api.ts:24`); no new token work for the owner.

**Instagram Reels** - [Content Publishing](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/content-publishing), [IG User Media reference](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media): 124's container flow with `media_type=REELS`. With `upload_type=resumable` the container answer carries a `uri` on `rupload.facebook.com/ig-api-upload/v27.0/{container}`, and the bytes go there exactly as Facebook's (OAuth header, `offset`, `file_size`) - **no public URL is needed for any video**, which is the ticket's "resumable upload to Meta". Then 124's own wait on `status_code` (`FINISHED`/`ERROR`/`EXPIRED`, polled once per minute, at most 5 per the docs) and `media_publish`. `caption` keeps 123's limits (2200 characters, 30 hashtags, 20 @tags). Counts against the same 100-posts-per-24 h limit 124 reads (`content_publishing_limit`); containers are limited to 400 per 24 h and expire after 24 h.

**Facebook Page Stories** - [Page Stories API](https://developers.facebook.com/docs/page-stories-api/):
- Photo: upload via `POST /{page}/photos` with `published=false` (123's existing route), then `POST /{page}/photo_stories` with `photo_id`; answers `post_id`.
- Video: `POST /{page}/video_stories` `upload_phase=start` → rupload (same protocol as Reels) → `upload_phase=finish`; answers `post_id`.
- No text, no link, no sticker parameter exists; no scheduling parameter exists. A photo or video **used in a previously published post is refused** by Meta. `GET /{page}/stories` lists them with `status` `PUBLISHED`/`ARCHIVED` and a `url`.

**Instagram Stories** - same Content Publishing guide and media reference: a container with `media_type=STORIES` and `image_url` (picture) or resumable upload (video), then `media_publish`. The reference's Story Limitations: **stories expire after 24 hours; publishing stickers (link, poll, location) is not supported**; `alt_text` is not supported for reels and stories; a story container takes no `caption`. So on both networks a Story is one picture or one video, no text, no link, gone after 24 hours - the doc page and `draft show` say so.

**Video limits** (the two reference tables above):

| Target | Container | Length | Size | Aspect / resolution |
| --- | --- | --- | --- | --- |
| Facebook Reel | .mp4 recommended, H.264/H.265, fixed 24-60 fps | 3-90 s | not stated; Meta refuses at processing | 9:16, minimum 540x960 |
| Facebook Story video | same as FB Reel | 3-60 s | not stated | 9:16, minimum 540x960 |
| Instagram Reel | MOV/MP4, H.264/HEVC, moov atom at front, 23-60 fps | 3 s-15 min | 300 MB | 0.01:1-10:1, 9:16 recommended, ≤1920 px wide |
| Instagram Story video | MOV/MP4, same codecs | 3-60 s | 100 MB | 0.1:1-10:1, 9:16 recommended |
| Instagram Story image | JPEG | - | 8 MB | 9:16 recommended |

The plugin checks locally only what it can cheaply and surely: the file starts with an MP4/MOV `ftyp` box (as `badPicture` checks JPEG magic in `drafts.ts:74`), and its size is under the smallest cap of the draft's networks (300 MB one-network Instagram Reel, 100 MB Instagram Story video; Facebook states no cap). Length, aspect, fps and codec stay Meta's checks: its processing error or `ERROR` container is recorded `failed` with Meta's line, as 123 records refusals - no MP4 parser and no ffmpeg dependency in the plugin.

### Drafts, the key, the writes

- `draft new` gains `--kind reel|story` (absent = today's post) and `--video <mp4|mov>`; a reel also takes `--cover <jpeg>` (8 MB, JPEG). A reel needs a video and may have text (the caption/description); a story needs exactly one of `--picture` or `--video` and refuses a text; a post stays as it is. The draft folder (`.arthur/marketing-meta/drafts/<project>/<n>/`) keeps `video.mp4` (or `.mov`) and `cover.jpg` beside `picture.jpg`, each written under a temporary name and renamed; `draft.json` gains `kind`, read as `post` when absent so 123's existing drafts stay readable. `draft edit`/`drop`/`show`/`drafts` cover the new fields; edit still resets states and changes the key.
- The key stays `meta <verb> <project>/<n>` plus the 12-character sha256, now over the kind, networks, text, picture, cover and video bytes and, for `schedule`, the UTC time (`hashOf` in `drafts.ts`; the video hashed as a stream, never read whole into memory). `delete` stays `meta delete <project>/<network>/<post id>`. Same `outside` decision gate (`gate` in `meta-writes.ts`), one use, a new yes per retry, writes refused inside a job - nothing changes in orchestration this time.
- Publish/schedule/unschedule/delete keep their commands; the draft's kind picks the route. Per-network state (`draft`/`scheduled`/`published`/`failed`/`unknown`/`missed`) is unchanged; "Facebook published but Instagram refused" keeps working per network.
- Scheduling: a Facebook Reel schedules on Meta (`video_state=SCHEDULED`, 10 minutes to 29 days; unschedule = `DELETE /{video_id}`). Instagram Reels and both networks' Stories have no API scheduling, so they use 124's slot-and-timer (saved in the draft, `draft.lock` with `wx`, 60 s look, `missed` after 30 minutes with a notice and a new yes, throttle retries each minute) - 135 extends the timer from "IG slots" to "due slots of any network and kind". `arthur meta scheduled` already says it lists the slots Arthur keeps.
- The rupload client: a new option `uploadUrl?` defaulting to `https://rupload.facebook.com/v27.0`, checked like `apiUrl` (https, or http on loopback for the fake). The plugin builds `video-upload/…` and `ig-api-upload/…` paths from it and **ignores the `upload_url`/`uri` Meta answers**, so bytes and token only ever go to the configured host; the token travels in the `Authorization` header as everywhere in `graph-api.ts`. Uploads get their own timeout (15 minutes instead of `TIMEOUT_SECONDS` 30 s) and stream the file. One interrupted upload is resumed once from `bytes_transfered`, then recorded `failed`.
- Links recorded with a published network: Instagram from the media's `permalink` field (documented); a Facebook Story's `url` from `GET /{page}/stories` (documented); a Facebook Reel's from `/{video_id}?fields=permalink_url` ([INFERENCE] that a reel video carries `permalink_url` as Page videos do; the reels-publishing page does not show the field - entry 133's smoke run checks it, else the line carries the video id alone).
- Facebook Story delete: `DELETE /{post_id}` with `pages_manage_posts`, as 123 deletes posts. [INFERENCE] - the Page Stories API page documents no delete; 135's smoke run proves it, else `delete` for a Facebook story is refused with "delete it in the app" and the doc page says so.

### Roadmap entries and their order against 124 to 129

Next free number is 133 (116-121 AR0214, 122-129 AR0770/AR0773, 130-131 AR0775, 132 AR0790). All three join the `## Marketing (Meta)` section after 129, with an order-note paragraph:

- **133. Marketing (Meta): video drafts, and Facebook Reels on the owner's word** - `--kind reel`, `--video`, `--cover`, the hash over the video, the rupload client and `uploadUrl`, `/{page}/video_reels` start/upload/finish, Meta-side schedule (29 days), unschedule and delete, the 30-reels limit named on error. Depends on: 123. Budget raise about 140.
- **134. Marketing (Meta): Instagram Reels** - `media_type=REELS` with `upload_type=resumable`, the caption limits, `cover_url` from the kept cover via 124's temporary-photo URL, 124's container wait, timer slots for reels, `content_publishing_limit` before publish. Depends on: 133, 124. Budget raise about 80.
- **135. Marketing (Meta): Stories on Facebook and Instagram** - `--kind story`, `photo_stories` and `video_stories`, `media_type=STORIES`, the no-text/no-sticker/24-hour rules in the doc pages and `draft show`, timer slots for stories on both networks, delete on both. Depends on: 134. Budget raise about 140; the first entry also updates the marketing-meta row of `spec/vision.md` to name Reels and Stories, as 125 adds "ads".

Ads (125 to 129) neither need nor are needed by 133 to 135: 125 depends on 122 only, and 133 to 135 depend on 123/124 only, so the two strands may be built side by side after 124; the order note says so. Each entry gets Package, Delivers, Done means with edge cases (tested against the fake host and 122's fake Graph API, its shapes file gaining each route with its source page and date), Depends on, Size (a day each), Covers: none (new: AR0791), on 122 to 124's pattern.

**Line budget.** `marketing-meta`'s `src/` is at exactly 900 of 900 today (measured with `test/structure.ts`'s width formula), so every new entry states its own raise, recorded in its ticket's Decisions, as 125 to 129 do - and 124 (AR0782), still unbuilt, will need its own raise under the same rule, so the raises cannot hide each other.

**Left alone:** orchestration (the `outside` kind already covers these verbs and keys), the core, the channels, the decision commands, the reads of 122, ads 125 to 129, comments (AR0771). No carousels, no collaborators, no music tagging, no trial reels, no location tags, no insights.

## Not available directly

- **Scheduling a Story (both networks) or an Instagram Reel.** Neither `photo_stories`/`video_stories` nor the IG container has a schedule parameter (pages checked above). Option 1: 124's slot-and-timer in `arthur run`, extended to these kinds - cost: about 30 lines over 124; risk: a slot missed while Arthur is down becomes `missed` and needs a new yes, as 124 already handles. Option 2: a one-off `schedule` plugin entry waking an agent - cost: none in the plugin; risk: the publish hangs on a model's turn and the used-up decision no longer fits. Recommendation: Option 1; the plan follows it.
- **A cover image for a Facebook Reel.** The finish call takes no cover; the documented way is [`POST /{video_id}/thumbnails`](https://developers.facebook.com/docs/graph-api/reference/video/thumbnails) with `source`, which needs `pages_read_user_content` and `pages_manage_engagement` - neither in the plugin's six permissions. Option 1: skip it, Meta picks the cover from the video; `--cover` applies to Instagram only, the doc page says so - cost: none; risk: a worse Facebook cover. Option 2: the thumbnails edge, the owner remaking his token with the two extra permissions (doc steps 2 and 3) - cost: token churn for every setup and two more scopes held; risk: none known. Recommendation: Option 1; the plan follows it, and Option 2 stays a one-entry change if the owner wants it.
- **A public URL for the Instagram Story picture and the Reel cover.** Images have no resumable upload (`upload_type=resumable` is video-only per the media reference), and Meta curls `image_url`/`cover_url` from a public server while Arthur exposes nothing. Option 1: 124's unpublished temporary Page photo URL - cost: none beyond 124; risk: the same unconfirmed one 124's smoke run proves, with 124's fallback (the agent puts the file on the project's site and passes a URL). Option 2: a project site upload first - cost: a site per project; risk: public before the post. Recommendation: Option 1, shared with 124's outcome.
- **Links and stickers on a Story.** The media reference says publishing stickers (link, poll, location) is not supported, and the Page Stories API has no such parameter. Option 1: publish without them, the limitation stated in `docs/commands/meta.md` and shown by `draft show` - cost: none; risk: the owner expects a link sticker and must add it by hand in the app. Option 2: the owner adds stickers manually after Arthur publishes - cost: a manual step; risk: forgotten. Recommendation: Option 1, with Option 2 named in the doc page as the manual way.

## Files

- `spec/roadmap.md` - the only file this ticket's worker changes: entries 133, 134 and 135 in `## Marketing (Meta)` after 129, each with Package, Delivers, Done means and edge cases (a video that is not MP4/MOV or over the network's cap; Meta's processing error recorded `failed` with its line, codes 1363040/1363127/1363128/1363129 named; a reel scheduled over 29 days; the 30-reels and 100-posts limits; an interrupted upload resumed once from `bytes_transfered`; a container `ERROR`/`EXPIRED`; a story with text, with a link asked for, or reusing an already-posted photo; a missed slot while Arthur was down; an `unschedule` racing the timer; a token that dies before a due slot; one network published and the other refused), Depends on, Size, Covers: none (new: AR0791); the order-note paragraph (133 to 135 follow 124, independent of 125 to 129); the budget raises about 140/80/140 named in each entry.

## Risks

- **Something goes public the owner did not approve.** The key's hash now covers the kind, networks, text, picture, cover and video bytes and the time; one decision, one use; writes refused in a job; an agent only for its own project - all 123's machinery, unchanged.
- **A video posted twice.** An upload or finish that times out leaves the network `unknown`, nothing retries on its own; the timer marks a slot `publishing` under `draft.lock` before its first call (124's rule, extended).
- **The token or the bytes go to a wrong host.** The answered `upload_url`/`uri` is ignored; paths are built from the checked `uploadUrl` option; the token stays in the `Authorization` header; redirects stay refused. [INFERENCE] rupload accepts `Authorization: OAuth <token>` as its docs show for both products; 133's smoke run proves it on a real reel before anything else is built.
- **Memory and timeouts on a 300 MB file.** The hash and the upload stream the file; uploads get a 15-minute timeout; `TIMEOUT_SECONDS` stays 30 s for everything else.
- **The budget hides a collision.** The package sits at 900/900 and 124 is unbuilt; each entry (and 124's own ticket) states its own raise in its ticket's Decisions, so none masks another.
- **Unconfirmed Meta behavior.** The Facebook Reel permalink and the Facebook Story delete are [INFERENCE], each with a stated fallback and a smoke run in its entry; the temporary-photo URL risk is 124's, shared, with 124's fallback.
- **Meta changes.** v27.0 stays pinned in `apiUrl` and now `uploadUrl`; the fake's shapes file names each new route's source page and the date read.

## How to test

- **Settled from Meta's documentation with links** (Reels endpoints and phases, Stories photo and video, `media_type=REELS`/`STORIES`, stickers, links, scheduling, the 24 hours, the video limits, the resumable upload, the cover): the tables and sections under Approach, checked by the plan review against the five linked pages.
- **How a video reaches Meta:** the rupload protocol under Approach; entry 133's Done means tests it against the fake Graph API's rupload route, and its smoke run proves the OAuth header on a real reel.
- **Drafts with a video or a Story, and the decision key and hash:** entry 133's Done means (the kind, the files, the stream hash, 123's drafts still readable with no `kind`), tested against the fake host.
- **Scheduling:** 133 (Meta-side, 29 days), 134 and 135 (124's timer extended), each entry's Done means with the missed-slot and racing-unschedule edge cases on the fake host's clock.
- **The line budget:** the three raises in the worker's `spec/roadmap.md` diff, each "recorded in the ticket's Decisions" as 125 to 129 word it.
- **The entries and their order against 124 to 129:** the order-note paragraph; run by the worker: a throwaway run of `parseRoadmap` and `joinBoard` from `site/scripts/roadmap.ts` over `spec/roadmap.md` and `spec/build.json` confirming 133 to 135 are unique and sit under `## Marketing (Meta)`, then `npm test` once with `timeout` 1800.

## Open questions

- Are the budget raises right for you - about 140 (133, video drafts and Facebook Reels), 80 (134, Instagram Reels) and 140 (135, Stories), taking `marketing-meta` toward about 1260 before the ads entries' own raises?
- Meta asks apps to disclose AI-made content: `is_ai_generated` exists on Facebook Reels, video Stories and Instagram containers, defaulting to false. Your agents make these videos and pictures - should drafts carry an `--ai` flag (in the key's hash), always send `true`, or leave it unset?