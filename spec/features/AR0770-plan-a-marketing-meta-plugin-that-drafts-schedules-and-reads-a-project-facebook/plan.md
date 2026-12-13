# AR0770 - Plan

- Job: 2026-12-13-plan-3ee33035
- Planned at: fb479205a5965802d8b457415df94d487a254c54

## Approach

### What it can do and how it works

**What it does.** A new plugin, `marketing-meta`, adds one command, `arthur meta`. It puts posts on a project's Facebook Page and on the Instagram account linked to that Page. A post is text and at most one picture. The plugin can publish a post now, schedule it for later, unschedule it, or delete a post. It reads only what it needs for that: the token's health, the posts already published, and the scheduled ones. It does not touch comments, replies, hiding comments or messages; AR0771 covers those later. Ads stay Later. Insights are out too.

**What the owner sets up once** (the plugin's doc page gives each step):
1. He creates a Meta app of type Business and adds himself as its admin.
2. In Graph API Explorer he gets a user token with the permissions below, exchanges it for a long-lived one, and reads the Page token from `/me/accounts`.
3. He puts the Page token in `.env` as `ARTHUR_MARKETING_META_TOKEN`, or `ARTHUR_MARKETING_META_<INSTANCE>_TOKEN` for a named instance.
4. He adds `marketingMeta({ instances: [{ tokenEnv }] })` to `arthur.config.ts`, and `marketingMeta.project({ page: "<page id>", instagram: "<IG user id>" })` to the project's file. `instagram` is optional; without it the project has a Facebook side only.
5. He restarts, then runs `arthur meta status` (or `arthur doctor`) to check the token, the permissions, the Page and the Instagram account.
6. He repeats steps 2 and 3 only when the token dies: a password change, logout, app removal or a security event. Arthur warns him when that happens.

**Commands.** Every command takes `--project <name>`.

| Command | What it does | Who may run it |
| --- | --- | --- |
| `arthur meta status` | Token valid or not, its permissions, its expiry; the Page name and Instagram username; Instagram posts left today out of 100 | any agent of the project, alone |
| `arthur meta posts [--network facebook\|instagram] [--limit n]` | The latest published posts: network, id, time, link, first line | alone |
| `arthur meta scheduled` | Facebook's scheduled posts, read from Meta, and the Instagram slots Arthur keeps | alone |
| `arthur meta drafts`, `arthur meta draft show <n>` | The project's drafts; one draft's text, picture path, networks, state and key | alone |
| `arthur meta draft new --networks facebook,instagram --text-file <f> [--picture <jpeg>]` | Makes draft `<n>` and keeps a copy of the picture | alone |
| `arthur meta draft edit <n> [--text-file] [--picture] [--networks]`, `arthur meta draft drop <n>` | Changes or drops a draft that is not scheduled, published or unknown | alone |
| `arthur meta publish <n> --decision <id>` | Puts draft `<n>` live now on its networks | **owner's yes** |
| `arthur meta schedule <n> --at <time> --decision <id>` | Schedules it for 10 minutes to 30 days ahead | **owner's yes** |
| `arthur meta unschedule <n> --decision <id>` | Cancels a scheduled draft | **owner's yes** |
| `arthur meta delete <network> <post id> --decision <id>` | Deletes a published post | **owner's yes** |

- "Any agent of the project" means the coordinator for any project, and a project's own agent (`agent:<p>`) only for its own project. Once AR0214's entry 116 lands, its role agents count too (`agent:<p>/<name>`, for example the marketing agent). The check uses `collect("actor")`.
- Every command is refused inside a job.
- `--at` takes `YYYY-MM-DDTHH:MM` in the config's `timeZone`, or an ISO time with an offset.

**The path of one post, from draft to live:**
1. An agent writes the text and makes the picture, then runs `arthur meta draft new ... --picture post.jpg`. The plugin checks the picture first: JPEG, at most 8 MB for Instagram and 10 MB for Facebook. It also checks the caption limits: 2200 characters, 30 hashtags, 20 @tags. It answers `draft shop/3`.
2. The agent runs `arthur meta schedule 3 --at 2026-12-20T18:00` without a decision. Nothing is sent. The command prints the exact line to ask the owner, with the post's key: `arthur decision ask --kind outside --what 'meta schedule shop/3 2026-12-20T17:00Z 3f9a0c1d2b4e' --question '<what he decides>' --option '<the approval>' --project shop`.
3. The agent asks that question. It shows the owner the text from `draft show` and sends the picture with `arthur send --file`. The owner answers with the decision id in his message ("AR-D812 yes"), and the agent records his answer.
4. The agent runs the same command with `--decision AR-D812`. The plugin checks that the decision is the owner's own answer, that it picked the approval, that it has not been used, and that its key matches this exact text, picture, networks and time. Only then does it call Meta.
   - Facebook schedules the post itself.
   - For Instagram, the slot is saved in the draft.
5. At the time, Facebook publishes on its own. For Instagram, `arthur run`'s timer publishes and sends the project's agent a message with the post's link. If the publish fails, the owner also gets a notice.
6. Each post needs a new yes. If the draft is edited, its key changes and the old yes no longer fits. If Meta refuses a post, it goes out again only on a new yes.

### What changes

This ticket's worker writes only `spec/roadmap.md`: entries 122 to 124 and a Later entry 125. AR0214, approved, holds 116 to 121, and 122 is the next free number. I checked the other approved plans (AR0655, AR0667, AR0669, AR0128, AR0527): none holds a number above 115. The code comes later, in those entries' own tickets. For the gaps in Meta's API, the plan follows the recommended options under Not available directly.

**Meta's side.** I reused the earlier plan (3ab3a543), cut down to posts. Today I re-read the four Meta pages that carry the load (Graph API v27.0):
- the scheduling window on [Page posts](https://developers.facebook.com/docs/pages-api/posts/): "between 10 minutes and 30 days";
- [Page photos](https://developers.facebook.com/docs/graph-api/reference/page/photos/): 10 MB, `temporary=true`, `scheduled_publish_time`;
- the [Page scheduled_posts edge](https://developers.facebook.com/docs/graph-api/reference/page/scheduled_posts/);
- the [IG Media reference](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media): `DELETE` needs `instagram_manage_contents`, and a role through Business Manager also needs `ads_management` or `ads_read`.

App setup:
- **App:** type Business. It has no Development/Live mode, and the owner, as admin, gets Standard Access to his own Page with no App Review ([app types](https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/app-types), [access levels](https://developers.facebook.com/docs/graph-api/overview/access-levels/)). Page tasks needed: `CREATE_CONTENT`.
- **Permissions** (none needs App Review or Business Verification for the owner's own Page and account, per the [permissions reference](https://developers.facebook.com/docs/permissions/)):

| Feature | Permissions |
| --- | --- |
| Find the Page | `pages_show_list` |
| Read the Page's posts | `pages_read_engagement` |
| Publish, schedule, unschedule, delete on Facebook | `pages_manage_posts` |
| Instagram account and posts | `instagram_basic` |
| Publish on Instagram | `instagram_content_publish` |
| Delete on Instagram | `instagram_manage_contents` |

- **Token:** a long-lived Page token made from a long-lived user token has "no expiration date" ([long-lived tokens](https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived/)).
  - It still dies on error 190, subcodes 460, 458 and 463 ([token errors](https://developers.facebook.com/docs/facebook-login/access-tokens/debugging-and-error-handling/)).
  - The `instagram_*` permissions are not on Meta's never-expiring list ([auth vs data](https://developers.facebook.com/docs/facebook-login/auth-vs-data/)).
  - Renewal is the owner's own steps 2 and 3. Arthur never holds the app secret.
  - A System User token is the documented alternative ([system users](https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens/)).
  - The plugin checks the token at start (its `doctor` requirement) and once a day in `start()` with `debug_token` (`is_valid`, `scopes`, `expires_at`). It sends a `notice` when the token is invalid, lacks a permission, or ends within 14 days.

**Config.**
- `marketingMeta({ instances: [{ name?, tokenEnv }], apiUrl? })`.
  - `apiUrl` defaults to `https://graph.facebook.com/v27.0`.
  - It must be https, or http on loopback only, by the same check as `telegram-options.ts:21`.
  - The env name comes from the core's `prefix()` (`packages/core/src/env.ts:111`): `marketing-meta` becomes `ARTHUR_MARKETING_META_`.
- The piece `marketingMeta.project({ instance?, page, instagram? })` is checked by `piece`, as `dokploy.project` is.
- At use, the plugin reads `/{page}?fields=access_token,instagram_business_account`. It refuses a Page with no linked account, or one linked to a different account than the piece names.

**The `outside` decision kind (orchestration).** All of this is reused from the earlier plan.
- `KINDS` in `decision-log.ts` gains `outside`.
- `ask` in `decision-writes.ts` requires exactly one `--what` and an approval option for it.
- `impact()` makes it high-impact, so the owner's message must name the decision's id.
- `decision-commands.ts:78` accepts `--what` for `outside`.
- In `refusal()` in `decision-use.ts`:
  - `approves` covers `outside`;
  - the key must be in `ask.what`;
  - the "needs the owner's decision" line prints `--what '<key>'`.
- Policy and recommendation answers are already refused there. Each decision is used once: the used-again rule (`/^(merge|planned) /`) stays as it is, so a retry needs a new yes. This is simpler and safer than the earlier plan's retry pass.
- **The key** is `meta <verb> <project>/<n>` followed by a 12-character sha256 of the networks, the text, the picture bytes and, for `schedule`, the UTC time. `delete` uses `meta delete <project>/<network>/<post id>`.
- Orchestration is at 3322 of 3322 (measured with the structure test's formula). Entry 123 raises it by about 8 lines and records that in its ticket's Decisions.

**Drafts and the picture.**
- Drafts live in the plugin's own folder (`host.folder`, `.arthur/marketing-meta/`): `drafts/<project>/<n>/` holds `draft.json` and `picture.jpg`. Each file is written under a temporary name and renamed.
- Each network has its own state in the draft: `draft`, `scheduled`, `published`, `failed`, `unknown` or `missed`, with Meta's ids and links.
- Facebook gets the picture uploaded with `source`:
  - `POST /{page}/photos`, with `message` and, for a schedule, `published=false` and `scheduled_publish_time`;
  - text only: `POST /{page}/feed`;
  - unschedule and delete: `DELETE /{id}`.
- Instagram fetches the picture from a URL, and Arthur exposes nothing. So at publish time the plugin uploads the picture to the Page as an unpublished temporary photo (`published=false`, `temporary=true`) and reads that photo's own Meta URL. Then it creates the container (`POST /{ig}/media`), waits for `status_code` `FINISHED`, and publishes (`media_publish`).

**Instagram schedule.**
- Instagram's API has no scheduling, so the slot is saved in the draft.
- A timer in `start()` (only in `arthur run`) looks every 60 s for due slots and publishes them. It takes `draft.lock` with `wx`, so an `unschedule` running at the same moment is refused, not raced.
- A slot missed by more than 30 minutes becomes `missed`. The owner gets a `notice`, and the project's agent gets a `coordinator-message` (entry 86 routes it by `project`). A publish then needs a new yes.
- On a throttle error (4, 17, 32, 613), the timer retries each minute until those 30 minutes run out.
- `content_publishing_limit` is read before each Instagram publish (100 posts per 24 h, [rate limiting](https://developers.facebook.com/docs/graph-api/overview/rate-limiting/)).

**Line budget:** 900 for `marketing-meta`, the same as dokploy, plus orchestration's raise of about 8 lines.

**Left alone:** the core, dokploy, the channels and `spec/vision.md` (entry 122 adds a vision plugin row, as dokploy has). No webhooks, no polling of comments or messages (AR0771), no ads (125), no insights, no carousels, reels, stories or links as fields. No app secret.

## Not available directly
- **A public post without App Review.** A Development-mode app's posts are visible only to the app's role users ([app modes](https://developers.facebook.com/docs/development/build-and-test/app-modes/)).
  - Option 1: a Business-type app, which has no modes and gives the owner Standard Access as admin - cost: the owner picks that type when he creates the app; risk: Meta's dashboard may no longer offer it, which the docs do not show.
  - Option 2: Live mode, with App Review and Business Verification - cost: weeks of review and screencasts; risk: a refusal.
  - Option 3: stay in Development mode - cost: none; risk: only the owner sees the posts, so the goal fails.
  - Recommendation: Option 1. Entry 122's smoke run checks it before anything else is built: the owner posts one test post in Graph API Explorer, looks at it from a logged-out browser, then deletes it.
- **A public URL for an Instagram picture.** Meta fetches it from the internet, and Arthur exposes nothing.
  - Option 1: the Page's own URL of an unpublished temporary photo - cost: about 20 lines; risk: Meta may refuse its own URL of an unpublished photo, which I could not confirm from the docs.
  - Option 2: the agent puts the picture on the project's site first (for example with `arthur dokploy upload`) and passes `--picture-url` - cost: a site per project; risk: the picture is public before the post.
  - Option 3: an S3-style bucket - cost: a new outside service and a new secret; risk: more setup.
  - Recommendation: Option 1. If entry 124's smoke run shows Meta refuses the URL, 124 switches to Option 2 on the owner's word.
- **Instagram scheduling.** The content publishing API has no schedule parameter.
  - Option 1: the plugin's own timer in `arthur run` - cost: about 60 lines; risk: a slot missed while Arthur is down, which becomes `missed` and needs a new yes.
  - Option 2: a one-off `arthur schedule add` that wakes an agent at the time - cost: none in the plugin; risk: the publish depends on a model's turn, and the decision, used up at scheduling, no longer fits.
  - Recommendation: Option 1.

## Files
- `spec/roadmap.md` is the only file this ticket's worker changes.
  - **Order note.** One paragraph in the order notes: Marketing (Meta) (122 to 124, AR0770) follows Herdr on the owner's word of 2026-12-13. It needs the project files (103), `arthur doctor` (80), the option tables (93), `arthur plugin new` (66), the decision log (96) and project agents' routing (85 to 87), all merged. It took the next free numbers after AR0214's 116 to 121. Comments and messages are AR0771, planned after 124.
  - **New section.** A section `## Marketing (Meta)` after `## Herdr`. Each entry has Package, Delivers, Done means with edge cases, Depends on, Size, and Covers: none (new: AR0770).
    - **122. Marketing (Meta): the plugin, its token, status and reads.**
      - Package: `marketing-meta`, made with `arthur plugin new marketing-meta --budget 900`.
      - Delivers:
        - the options, the piece, the Graph client (token in the `Authorization` header, `redirect: "error"`, a timeout, the token written `[token]` in every line);
        - `status`, `posts` and `scheduled`;
        - the doctor requirement and the daily `debug_token` check and notice;
        - refusal inside a job, and of another project's agent.
      - Also:
        - `packages/marketing-meta/docs/marketing-meta.md` (the owner's setup and renewal) and `docs/commands/meta.md`;
        - the fake Graph API with a shapes file naming each source URL, and its drift test, as `packages/dokploy/test/fake-shapes.test.ts`;
        - rows in `test/job-gate.test.ts` and `test/option-tables.test.ts`;
        - `arthur.config.example.ts`, README, `docs/architecture/core-and-plugins.mmd`, a vision row;
        - one line each in `packages/orchestration/roles/coordinator.md` and `project.md`.
      - Edge cases:
        - an expired or invalidated token (190 with 463, 460, 458);
        - a removed permission (200 or 10, the permission named);
        - a Page without a linked Instagram account, or a different one;
        - a project without the piece;
        - an unknown or ambiguous instance;
        - rate limiting (4, 17, 32, 613, one line naming the wait);
        - Meta's `paging.next` URL, which holds the token, never printed or followed.
      - Smoke: the test post from Not available directly.
      - Size: a day.
    - **123. Drafts, and Facebook publish, schedule, unschedule and delete, on the owner's word.**
      - Delivers:
        - `draft new|edit|show|drop` and `drafts`;
        - the key;
        - Facebook's `publish`, `schedule`, `unschedule` and `delete`;
        - orchestration's `outside` kind (files as above, with tests in `decision-use.test.ts`);
        - the `decision.owner` row in `docs/plugin-api.md`;
        - the kind in `packages/orchestration/docs/commands/decision.md`;
        - orchestration's budget raise, recorded in the ticket's Decisions.
      - Edge cases:
        - a post Meta refuses (100, 324, 368), recorded as `failed` with Meta's line;
        - a time in the past, under 10 minutes or over 30 days away;
        - a draft edited after the decision;
        - a decision of another kind or another project, already used, answered by policy or recommendation, or picking option 2;
        - `--what` missing or given twice on an `outside` ask;
        - no answer from Meta, recorded as `unknown` and never retried on its own;
        - a picture over 10 MB or not a JPEG;
        - an edit or drop of a scheduled or published draft;
        - an empty text with no picture.
      - Depends on: 122, 96, 86.
      - Size: a day.
    - **124. Instagram publish, schedule and delete.**
      - Delivers: the temporary-photo URL, the container path, the timer and its lock, `content_publishing_limit`, and Instagram's `unschedule` and `delete`.
      - Edge cases:
        - no picture, or a picture over 8 MB;
        - a caption over 2200 characters, 30 hashtags or 20 tags;
        - a container `ERROR` or `EXPIRED`;
        - the 100-post limit reached;
        - a missed slot, including while Arthur was down;
        - an `unschedule` racing the timer;
        - a project without `instagram`;
        - a token that dies before a due slot (the notice, the slot `failed`);
        - Facebook published but Instagram refused: the draft keeps each network's state, and a new yes publishes only the network still to go.
      - Smoke: the temporary-photo URL.
      - Depends on: 123.
      - Size: a day.
  - **Later.** In `## Later`: **125. Marketing (Meta): ads through the Marketing API**, planned with the owner before any code.

## Risks
- **Something goes public that the owner did not approve.**
  - The key's hash ties his yes to the exact text, picture, networks and time.
  - Each decision is used once, and his message must name its id.
  - Writes are refused in a job, and a job's process never reads the token, as with dokploy.
  - An agent works only on its own project.
- **A post goes out twice.**
  - A publish that times out leaves the network `unknown`. Nothing retries on its own, and the agent checks `arthur meta posts` before asking again.
  - The Instagram timer marks a slot `publishing` under `draft.lock` before its first call.
- **The token leaks.** It travels only in the header, never in a URL. Redirects are not followed, and `paging.next` is never used.
  - [INFERENCE] Graph API accepts the token as an `Authorization: Bearer` header. Meta's pages I read show `access_token` in the query only. Entry 122's smoke run proves the header works; if it does not, the token goes in a POST body field, never a logged URL.
- **`debug_token` with a Page token as the caller.** [INFERENCE] that Meta accepts it. The `debug_token` page I fetched does not say which token may call it. If the smoke run shows it refused, `status` and the doctor line fall back to reading `/{page}`, and a missing permission is named by the failing call's error 200 or 10.
- **The orchestration budget.** It is at 3322/3322, and AR0214's entries raise it too. Entry 123 states its own raise of about 8 lines, so the two do not hide each other.
- **Meta changes.** v27.0 is pinned in `apiUrl`'s default, and the fake's shapes file names its source page and date.

## How to test
- **Meta's side (app, mode, permissions, review, token lifetime and renewal, with links):** set out under Approach and Not available directly, with links, and checked by the plan review. Entry 122's smoke run proves the app type, public visibility, the header and `debug_token`; entry 124's proves the picture URL.
- **Commands split into reads and writes, each write tied to a decision id, refused inside a job:**
  - each entry's Done means names its tests against the fake host and the fake Graph API;
  - the `outside` refusals in `packages/orchestration/test/decision-use.test.ts` (wrong kind, wrong key, used twice, policy, recommendation, option 2);
  - the in-job refusal row in `test/job-gate.test.ts`.
- **Polling of comments and messages:** moved out by the owner's word of 13.12. The order note names AR0771 as their home; grep `spec/roadmap.md` for `AR0771`.
- **How the picture reaches Meta, and how drafts are kept:** entries 123 and 124, with their Done means.
- **Ads in or out:** the Later entry 125.
- **The fake Graph API in Meta's documented shape:** entry 122's shapes file and its drift test.
- **Line budget and first roadmap entries:** 900 and the orchestration raise, in the worker's `spec/roadmap.md` diff.
- **Each entry with Done means and the named edge cases:** grep the diff for each one: an expired token (122), a removed permission (122), a post Meta refuses (123), a schedule time in the past (123), a Page without a linked Instagram account (122), rate limiting (122, 124).
- **Run by the worker:**
  - a throwaway run of `parseRoadmap` and `joinBoard` from `site/scripts/roadmap.ts` over `spec/roadmap.md` and `spec/build.json`, to confirm 122 to 125 are unique and each sits under a section;
  - `npm test` with `timeout` 1800, once.

## Open questions
- Is 900 lines the budget you want for `marketing-meta`, the same as dokploy, together with about 8 more lines for orchestration's `outside` decision kind?