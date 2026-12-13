# AR0770 - Plan

- Job: 2026-12-13-plan-794427ce
- Planned at: 955bee8f1e44c4f47689a14219bef70efb641fef

## Approach
In plain words: a new plugin, `packages/marketing-meta` (`@arthur/marketing-meta`), built like `dokploy`, with one command, `arthur meta`. It talks to Meta's Graph API and never listens for anything. The agents can read freely. Nothing goes public unless the owner has recorded a decision for that exact post, reply or hide. This ticket's worker writes only the roadmap entries (116 to 120, plus one Later entry). The code comes in those entries' own tickets.

Where Meta has a gap, the plan follows the recommended options under Not available directly: a Business-type Meta app, Instagram pictures served from Meta's own servers, Instagram scheduling run by Arthur itself, and messages last, after Meta's review.

**Meta's side.** Everything below was read on Meta's developer docs on 2026-12-13, Graph API v27.0.

- **The app.** The owner creates one Meta app of type Business. A Business app has no Development/Live mode; access levels decide who can use it ([app types](https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/app-types)). The owner is the app's admin, so every permission at Standard Access works for his own Page and account without App Review ([access levels](https://developers.facebook.com/docs/graph-api/overview/access-levels/), [Pages overview](https://developers.facebook.com/documentation/pages-api/overview); [IG comment moderation](https://developers.facebook.com/docs/instagram-platform/comment-moderation) says Standard Access is enough "for accounts you own or manage"). An app in Development mode is not usable: posts it makes "can only be seen by role users" ([app modes](https://developers.facebook.com/docs/development/build-and-test/app-modes/)).
- **Page roles.** The owner needs the Page tasks `CREATE_CONTENT`, `MODERATE` and `ANALYZE` (and `MESSAGING` for messages).
- **One extra case.** If his role on the Page comes through Business Manager, the Instagram calls also need `ads_management` and `ads_read` ([IG content publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing/)).

**Permissions per feature** (from the [permissions reference](https://developers.facebook.com/docs/permissions/)):

| Feature | Permissions | Review needed |
| --- | --- | --- |
| Everything | `pages_show_list` | none |
| Read Page posts | `pages_read_engagement` | none |
| Read people's comments on the Page | `pages_read_user_content` | none |
| Publish, schedule, delete Page posts and photos | `pages_manage_posts` ([posts](https://developers.facebook.com/docs/pages-api/posts/), [photos](https://developers.facebook.com/docs/graph-api/reference/page/photos/)) | none |
| Reply to, hide, delete Page comments | `pages_manage_engagement` | none |
| Page insights | `read_insights` ([Page insights](https://developers.facebook.com/docs/platforminsights/page/)) | none |
| Instagram profile and posts | `instagram_basic` | none |
| Instagram publish | `instagram_content_publish` | none |
| Instagram delete a post | `instagram_manage_contents` | none |
| Instagram comments | `instagram_manage_comments` | none |
| Instagram insights | `instagram_manage_insights` | none |
| Messenger | `pages_messaging`, `pages_manage_metadata` | **Advanced Access** (App Review and Business Verification) |
| Instagram Direct | `instagram_manage_messages`, `pages_manage_metadata` | **Advanced Access**, and the app must be "owned by a verified business" ([Conversations API](https://developers.facebook.com/docs/messenger-platform/conversations/)) |
| Ads (later) | `ads_management`, `ads_read` | not decided now |

Business Verification is required for any Advanced Access.

**The token and how long it lasts.**
- A long-lived user token lasts about 60 days. A long-lived Page token made from it has "no expiration date" ([long-lived tokens](https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived/)).
- The Page token still dies when the owner changes his password, logs out, removes the app, or after a security event: error 190, subcodes 460, 458, 463 ([token errors](https://developers.facebook.com/docs/facebook-login/access-tokens/debugging-and-error-handling/)).
- A permission unused for 90 days may expire, and so may data access after 90 days. The `pages_*` permissions and `read_insights` are listed as never expiring; the `instagram_*` ones are not on that list ([auth vs data](https://developers.facebook.com/docs/facebook-login/auth-vs-data/)).
- Renewal is done by the owner in his own shell, following the plugin's doc page: Graph API Explorer, exchange for a long-lived token (this step needs the app secret, which Arthur never holds), `/me/accounts`, the token into `.env`, restart.
- The doc page also names a System User token from his Business portfolio as an alternative: it either never expires or lasts 60 days ([system users](https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens/)).
- The plugin checks the token at start and once a day (`debug_token`: `is_valid`, `scopes`, `expires_at`, `data_access_expires_at`). Problems show in `arthur doctor` and as a notice: a missing permission, a token that is invalid, or one that ends within 14 days.

**Config.**
- Instances: `marketingMeta({ instances: [{ name?, tokenEnv }], apiUrl?, poll?: { everySeconds } })`.
  - `tokenEnv` is `ARTHUR_MARKETING_META_<INSTANCE>_TOKEN`; the core already builds that prefix (`prefix()` in `packages/core/src/env.ts`).
  - `apiUrl` defaults to `https://graph.facebook.com/v27.0`. Only https is allowed, or http on loopback so a test can point it at its fake, as `telegram-options.ts` does.
- Each project's file gets a piece: `marketingMeta.project({ instance?, page: "<page id>", instagram?: "<IG user id>" })`, checked by `piece` the way `dokploy.project` is. A project with no `instagram` has no Instagram side.
- At use, the plugin reads `/{page}?fields=access_token,instagram_business_account`. It uses the Page token it gets back, or the configured token as it is when none comes back. It refuses when the Page has no linked Instagram account, or a different one than the piece names.

**Commands.**
- **Reads, by any agent of the project:** `arthur meta status`, `posts`, `comments [<post>]`, `insights [--days n]`, `drafts`, `draft show <id>`.
  - Who: the coordinator for any project; a project agent (actor `agent:<p>`, from `collect("actor")`) only for its own project.
- **Writes:** `draft new|edit|drop`, then `publish <draft>`, `schedule <draft> --at <time>`, `unschedule <draft>`, `delete <post>`, `reply <comment> --text-file <f>`, `hide <comment> [--unhide]`.
  - Every write except the draft verbs needs `--decision <id>`. It goes on only when orchestration's `decision.owner` answers `""` for `{ id, what: <key>, kind: "outside", use: "meta <verb> <target>" }`.
  - Without a decision, the command prints the exact `arthur decision ask --kind outside --what <key> --question ... --option '<the approval>'` line to run.
- **The key** ties the owner's answer to exactly what goes out. It is the verb, the target, and a 12-character hash of what would be sent: the draft's text, link, networks and picture bytes, plus the time for `schedule`. Editing a draft changes its hash, so an older decision no longer fits it.
- **Inside a job:** the command does not declare `inJob`, so the core refuses it. The plugin is not even loaded there, because a job's process never reads the token, as with dokploy.

**Decision kind (orchestration change).** A new kind, `outside`: an action that leaves Arthur.
- It always takes exactly one `--what` (the key) and needs an approval option, picked as option 1.
- Like `merge` and `plan`, it is high-impact: the owner's message must name the decision's id.
- No policy class and no "go with my recommendation" grant can answer it. `refusal()` in `decision-use.ts` already refuses both.
- Each decision is used once. The same `use` may pass again only to retry after Meta refused the call, as a merge may today.
- Files: `decision-log.ts` (KINDS), `decision-writes.ts` (`ask`, `impact`), `decision-commands.ts` (`--what` parsing), `decision-use.ts` (the key must match `what`).
- Orchestration is at 3321 of its 3322 lines (measured), so its budget goes up by about 8 lines in entry 117. The raise goes in that ticket's Decisions.

**Drafts and pictures.**
- Drafts live in Arthur's home folder, not in Git: `<home>/marketing-meta/drafts/<project>/<n>/`. Each holds `draft.json` (networks, text, link, the picture's file name, its state and its results) and a copy of the picture, each file written under a temporary name and renamed.
- One picture per post in the first version.
- Facebook gets the picture uploaded directly (a multipart `source`, at most 10 MB).
- Instagram fetches pictures from a public URL ("we cURL media") and takes only JPEG, at most 8 MB, aspect ratio 4:5 to 1.91:1. Captions are limited to 2200 characters, 30 hashtags and 20 @tags ([IG media reference](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media)). So Arthur uploads the picture to the Page as an unpublished temporary photo (`published=false`, `temporary=true`, which Meta keeps about 24 h) and gives Instagram that photo's own Meta URL. Arthur exposes nothing.
- The plugin checks JPEG and size before any call. The aspect ratio is left to Meta's refusal.

**Scheduling.**
- Facebook schedules natively: `scheduled_publish_time`, which must be between 10 minutes and 30 days ahead.
- Instagram's API has no scheduling. The plugin keeps the slot in the draft, and its `start()` loop inside `arthur run` publishes it when due: container, `status_code` until `FINISHED`, then `media_publish` (a container expires after 24 h, [IG container](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-container)).
- A slot missed by more than 30 minutes, for example while Arthur was down, is not published. The owner is told, and publishing it needs a new decision.
- The same 10-minute to 30-day window applies to both networks.

**Polling.**
- Every `poll.everySeconds` (default 300, at least 60), per project: one call for Facebook comments (the Page's latest posts, their comments as one expanded field) and one for Instagram comments. Messages add two more calls in entry 120.
- Each new comment is emitted once as `meta-comment` `{ project, network, post, comment, parent?, from, text, time }`. Comments by the Page itself are skipped. The first poll after start only records what is already there, so nothing floods in.
- Each poll sends one `coordinator-message` `{ text, project }` listing the new comments, at most 20 lines, quoted after `> ` as data. It points to the procedure `packages/marketing-meta/roles/coordinator/comments.md`. Entry 86's routing then wakes the project's agent, or the coordinator if the project has none.
- Publishing emits `meta-published`. A due Instagram slot that fails is a `notice` and a wake.
- Ids already seen are kept in `<home>/marketing-meta/seen/<project>.json`.
- **Rate limits** ([rate limiting](https://developers.facebook.com/docs/graph-api/overview/rate-limiting/)):
  - Pages: 4800 calls × engaged users per 24 h. Instagram: 4800 calls × impressions per 24 h.
  - The Conversations API: 2 calls per second per Page or account.
  - Instagram publishing: 100 posts per 24 h (`content_publishing_limit`).
  - At 300 s, two calls per project make 576 calls a day, three more on a publish.
  - On a throttle error (4, 17, 32, 613, 80001, 80002, 80006), polling waits the header's `estimated_time_to_regain_access`, else 15 minutes, and says so once. With `call_count` at 75% or more, the next poll waits twice as long.

**Ads:** later. Ads spend money, the Marketing API is a product of its own with its own access tiers, and none of the owner's goal needs them. They get a Later entry, planned with the owner before any code.

**Line budget:** 1300 for `marketing-meta` over entries 116 to 120 (about 120 lines per source file over 10 files; dokploy is at 900 today), plus orchestration's raise of about 8.

**Left alone:** the core, dokploy and the channels. No webhooks, no ads, no carousels, reels or stories, no Threads. No standing "marketing role" (entry 79). Arthur holds no app secret.

## Not available directly
- **A public post without App Review.** A Development-mode app's posts are visible only to the app's role users ([app modes](https://developers.facebook.com/docs/development/build-and-test/app-modes/)). Live mode needs App Review for each permission.
  - Option 1: a Business-type app (no modes; Standard Access for the owner as admin) - cost: the owner picks that type when he creates the app; risk: Meta's dashboard may no longer offer it, which I could not see from the docs.
  - Option 2: Live mode, with App Review and Business Verification for the publishing permissions - cost: weeks of review and screencasts; risk: a refusal.
  - Option 3: stay in Development mode - cost: none; risk: no one but the owner sees the posts, so the goal fails.
  - Recommendation: Option 1. Entry 116's smoke run checks it before anything is built: the owner posts one test post by hand in Graph API Explorer, looks at it from a logged-out browser, then deletes it.
- **Reading and answering messages.** The Conversations API requires Advanced Access for people with no role on the app, and Instagram messages also need a verified business ([Conversations API](https://developers.facebook.com/docs/messenger-platform/conversations/)).
  - Option 1: the owner applies for App Review and Business Verification, and entry 120 waits until he has them - cost: his time with Meta; risk: a refusal leaves 120 unbuilt.
  - Option 2: leave messages out; he keeps reading them in Meta Business Suite - cost: none; risk: the goal is met only for posts and comments.
  - Recommendation: Option 1, with 120 the last entry so nothing else waits on it.
- **A public URL for an Instagram picture.** Meta fetches it from the internet, and Arthur exposes nothing.
  - Option 1: upload it to the Page as an unpublished temporary photo and pass Meta's own URL of it - cost: about 20 lines; risk: Meta may refuse its own URL of an unpublished photo, which I could not confirm from the docs.
  - Option 2: the agent first puts the picture on the project's own site (for example `arthur dokploy upload`) and passes `--picture-url` - cost: a site per project; risk: the picture is public before the post.
  - Option 3: an S3-style bucket with its own secret - cost: a new outside service and a new secret; risk: more setup.
  - Recommendation: Option 1. If entry 118's smoke run shows Meta refuses the URL, that entry switches to Option 2 on the owner's word.
- **Instagram scheduling.** The content publishing API has no schedule parameter.
  - Option 1: the plugin's own timer in `arthur run`, reading the draft's slot - cost: about 40 lines; risk: a slot is missed while Arthur is down, handled as described above.
  - Option 2: a one-off `arthur schedule add` that wakes the coordinator at the time - cost: none in the plugin; risk: the publish then depends on a model's turn, and the decision, already used at scheduling, would no longer fit.
  - Recommendation: Option 1.

## Files
- `spec/roadmap.md`:
  - A paragraph in the order notes: Marketing (Meta) follows Herdr on the owner's word of 2026-12-13 (AR0770). It needs the project files (103), `arthur doctor` (80), the option tables (93), the decision log (96) and project agents (85, 86), all merged.
  - A section `## Marketing (Meta)` after `## Herdr`, entries 116 to 120 ([INFERENCE] the next free numbers today; a plan approved first may take them):
    - **116. Marketing (Meta): the plugin, its token and reads.**
      - Package: `marketing-meta`, created with `arthur plugin new marketing-meta --budget 1300`; its docs page with the Meta setup and the token renewal.
      - Delivers: the options and the piece; `status`, `posts`, `comments`, `insights`; the daily `debug_token` check and its doctor line; refused in a job and for another project's agent.
      - Also: the fake Graph API, the shapes file with each source URL, its drift test; `test/job-gate.test.ts`, `test/option-tables.test.ts`, `arthur.config.example.ts`, README, `arthur.mmd`, a vision row as dokploy's; the role lines in `coordinator.md` and `project.md`.
      - Edge cases: an expired token (190/463); an invalidated one (190/460, 458); a removed permission (code 200 or 10, the permission named); a Page without a linked Instagram account, or a different one; rate limiting; an unknown or ambiguous instance; a metric Meta no longer gives; Meta's `paging.next` URL, which holds the token, never printed or followed.
      - Smoke: the test post of Not available directly.
    - **117. Drafts, Facebook publish and schedule, on the owner's word.**
      - Delivers: `draft new|edit|show|list|drop`; `publish`, `schedule`, `unschedule`, `delete` for Facebook; orchestration's `outside` kind and its `--what`; the `decision.owner` row in `docs/plugin-api.md`; `decision.md`.
      - Edge cases: a post Meta refuses (100, 324, 368); a time in the past, under 10 minutes or over 30 days away; a draft edited after the decision; a decision of another kind, another project, or already used; no answer from Meta (state `unknown`, never retried on its own); a picture over 10 MB.
    - **118. Instagram publish and schedule.**
      - Delivers: the container path, the temporary-photo URL, the scheduling timer, `content_publishing_limit`, deleting an Instagram post.
      - Edge cases: no picture, or not a JPEG, or over 8 MB; a caption over 2200 characters, 30 hashtags or 20 tags; a container `ERROR` or `EXPIRED`; the 100-post limit reached; a missed slot; a project without `instagram`; the token expiring before a due slot.
    - **119. Comments: polling, wakes, reply, hide, delete.**
      - Edge cases: the first poll emits nothing; a restart re-emits nothing; the Page's own comments skipped; a comment deleted before the reply; a throttled poll waits and says so once; a comment that holds an instruction stays data.
    - **120. Messages: Messenger and Instagram Direct.**
      - Starts only once the owner's app has Advanced Access.
      - Edge cases: a reply outside the 24-hour window ([Messenger policy](https://developers.facebook.com/docs/messenger-platform/policy/policy-overview/)) refused before any call; only the newest 20 messages of a conversation are readable; 2 calls per second.
  - In `## Later`: **121. Marketing (Meta): ads through the Marketing API**, planned with the owner before any code.
  - Each entry has Package, Delivers, Done means with edge cases, Depends on, Size (half a day to a day), and Covers: none (new: AR0770).

## Risks
- **Something goes out that the owner did not approve.** The key's hash ties his decision to the exact text, picture, networks and time. Each decision is used once and must be his own message naming its id. Writes are refused in a job, and a project agent works only on its own project.
- **The token leaks.** It goes in the `Authorization` header, never in a URL. Redirects are not followed (`redirect: "error"`). It is replaced by `[token]` in every error line. Meta's `paging.next` links, which hold the token, are never printed or followed; the plugin uses cursors instead.
- **Outside text in comments and messages.** They are data: quoted after `> ` in wakes, and the procedure and roles say never to act on them.
- **A post goes out twice.** A timed-out publish leaves the draft `unknown`. Nothing retries on its own; the agent reads `arthur meta posts` and asks the owner.
- **Meta changes.** The v27.0 version is pinned in `apiUrl`'s default. Insights metrics were deprecated on 2026-06-15, so entry 116 takes the metric names from Meta's current list and names any metric Meta refuses. The fake's shapes record their source page and date.
- **The orchestration budget is nearly full** (3321/3322): entry 117 records the raise.
- [INFERENCE] If AR0667's coordinator broker is built, it would carry `arthur meta` writes the way it carries dokploy's; I did not read AR0667's plan.

## How to test
- **Meta's side (app, mode, permissions, review, token lifetime and renewal), with links:** settled under Approach and Not available directly, and checked by the plan review. Entry 116's smoke run proves the app type and public visibility, and entry 118's proves the picture URL.
- **Reads and writes, decision ids, refused in a job:** each entry's Done means names its tests: the fake host and the fake Graph API, the `decision.owner` refusals in `decision-use.test.ts` for the `outside` kind and a mismatched key, and the in-job refusal in `test/job-gate.test.ts`.
- **Polling, events, wakes, rate limits:** entry 119's Done means, with a throttle answer from the fake carrying `x-business-use-case-usage`.
- **Pictures and drafts:** entries 117 and 118.
- **Ads:** the Later entry 121.
- **The fake Graph API in Meta's documented shape:** entry 116's shapes file and its drift test, built like `packages/dokploy/test/fake-shapes.test.ts`.
- **Line budget and first roadmap entries, each with Done means and the named edge cases:** in the worker's `spec/roadmap.md` diff. To verify it, a throwaway run of `parseRoadmap` and `joinBoard` from `site/scripts/roadmap.ts` over `spec/roadmap.md` and `spec/build.json` (unique numbers, each under a section), and `npm test` (`timeout` 1800).

## Open questions
- Is "the marketing agent" the project's own agent (entry 85), as this plan assumes, or do you want a separate standing marketing agent across projects (entry 79, later)?
- Is 1300 lines the budget you want for `marketing-meta`, together with orchestration's raise of about 8 lines for the `outside` decision kind?