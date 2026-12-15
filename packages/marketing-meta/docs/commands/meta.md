# arthur meta

Usage:

- `arthur meta status`; `arthur meta posts [--network facebook|instagram] [--limit <n>]`; `arthur meta scheduled`; `arthur meta stats [--network facebook|instagram] [--limit <n>]`
- `arthur meta ads status`; `arthur meta ads targeting interest|place <words>`; `arthur meta ads create <brief path>`; `arthur meta ads show <campaign>`; `arthur meta ads discard <campaign>`; `arthur meta ads start <campaign> [--decision <id>]`
- `arthur meta drafts`; `arthur meta draft new --networks <nets> --text-file <f> [--picture <jpeg>] [--alt <text>]`; `arthur meta draft edit <n> [--text-file <f>] [--picture <jpeg>] [--networks <nets>] [--alt <text>]`; `arthur meta draft show <n>`; `arthur meta draft drop <n>`
- `arthur meta publish <n>`; `arthur meta schedule <n> --at <time>`; `arthur meta unschedule <n>`; `arthur meta delete facebook <post id>`, each `[--decision <id>]`
- each `[--project <name>]`

Comes with the `marketing-meta` plugin (spec/roadmap.md, entries 122, 123, 125 and 126). Answered without the model.

The `marketing-meta` plugin reads and writes a project's Facebook Page and the Instagram account linked to it, through Meta's Graph API v27.0: the Page the project's piece, `marketingMeta.project({ instance?, page, instagram?, ads? })`, names, on the instance it names, else the unnamed one. Entry 122 reads; entry 123 adds drafts and Facebook's publish, schedule, unschedule and delete, each only on the owner's recorded decision; entry 125 adds `stats` and the ads reads (`ads status`, `ads targeting`); entry 126 adds the campaigns: a brief checked and created paused, shown as Meta holds it, started only on the owner's decision; Instagram's writes come with entry 124, each ad's stats, changes and the money watch with 127 to 129.

Who may run it: a project's own agent (`agent:<p>`, a role agent `agent:<p>/<name>` too) only for its own project; another project's is refused (`arthur meta: the agent of project <p> may not act on <q>: a project's agent acts on its own project alone`). The coordinator only for a project without its own agent (no `chat` in its `orchestration.project(...)`): for a project with one, every command is refused before anything is asked of Meta (`arthur meta: project <p> has its own agent; only agent:<p> runs arthur meta for it`), since the owner's Meta accounts are that agent's alone. The owner's own shell, outside every session, runs it for any project. Inside a job the command is refused before it acts (`arthur meta: refused inside a job <id>: ...`), and a job's CLI reads no env file, so the token is not there either.

Each token (the Page token, and the system user's ads token the instance's `adsTokenEnv` names, which every `ads` verb uses) travels only in the `Authorization: Bearer` header, never as a query parameter; the one exception is `debug_token`'s own documented `input_token` parameter, the token being inspected, which goes over https to the configured `apiUrl` alone. A redirect is never followed, Meta's `paging.next` URL, which may hold a token, is never printed or followed, and every printed or failing line writes each token the client holds `[token]`: the instance's two, and the Page node's own `access_token` once a read of the Page carried it.

## Reading

- `status`: three lines. First the token, from `debug_token`: `instance <name>: token valid|invalid (is_valid false), expires never|<day>, permissions all 8|missing <names>` (the 8 are the doc page's: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_contents`, `read_insights`, `instagram_manage_insights`). Then `page: <name> (<id>)`, from `/{page}?fields=name,access_token,instagram_business_account`. Then `instagram: @<username> (<id>), posts left today: <left> of <total>`, the posts an Instagram account may still publish through the API in its rolling 24 hours (Meta's limit, 100), from `/{ig}/content_publishing_limit`; a project whose piece names no `instagram` gets `instagram: none in the project's piece; the Facebook Page alone`.
- `posts`: the latest published posts, one line each, `<network> <id> <time> <link> <first line of its text>`, the newest first, both networks together: Facebook from `/{page}/published_posts?fields=id,created_time,message,permalink_url`, Instagram from `/{ig}/media?fields=id,caption,timestamp,permalink`. `--network facebook|instagram` keeps one network; `--limit <n>` (1 to 100, default 10) how many lines. `no posts` when there is none. `--network instagram` on a project whose piece names no `instagram` is refused.
- `scheduled`: Facebook's scheduled posts, from the Page's `scheduled_posts` edge (`fields=id,message,scheduled_publish_time`), one line each, `facebook <id> <time> <first line>`, the time the UTC moment the post goes live; `no scheduled posts` when there is none. The Instagram slots Arthur keeps join this list once entry 124 saves them; until then Instagram has nothing scheduled through Arthur.

Before anything of Instagram is asked, the Page is read with `fields=access_token,instagram_business_account`: a Page with no linked Instagram account while the piece names one, or linked to a different account, is refused in one line naming both ids.

## Post stats and the ads reads (entry 125)

- `stats`: each recent post's reach and engagement with the Page token, one line per post, the newest first, both networks together; `--network` and `--limit` as `posts`. Facebook from `/{post id}/insights?metric=post_total_media_view_unique,post_media_view,post_reactions_by_type_total,post_clicks` (the deprecated `post_impressions*` metrics' replacements): `facebook <id> <time> reach <n> views <n> reactions <n> clicks <n>`, the reactions map summed. Instagram from `/{media id}/insights?metric=reach,views,likes,comments,shares,saved,total_interactions`: `instagram <id> <time> reach <n> views <n> likes <n> comments <n> shares <n> saved <n> interactions <n>`. A post with no data yet is all zeros (Meta answers an empty data set); a metric Meta deprecates later prints Meta's invalid-metric error in one line, never a crash.
- `ads status`: the account of the piece's `ads`, with the system user's ads token. Five or more lines: `instance <name>: ads token valid|invalid (is_valid false), expires never|<day>, permissions all 5|missing <names>` (the 5: `ads_management`, `ads_read`, `pages_show_list`, `pages_read_engagement`, `instagram_basic`); `account act_<id>: <name>, currency <CUR>, time zone <tz>`; the money, `spending limit <amount>, spent <amount>`, or `no spending limit, spent <amount>`, or for a prepaid account `prepaid, balance <amount> (is_prepay_account), spent <amount>` (AR-D803: a prepaid account counts as limited by its balance); `payment method: on file (funding_source)` or `payment method: none: ads would get no delivery, add one in Billing`; and the campaigns Arthur keeps with each one's state (`creating`, `paused` or `started`; `ads create` writes them), `campaigns: none` until then. Amounts are Meta's minor units turned into the account's currency by the plugin's own table (PLN, EUR, USD, GBP); an account in any other currency is refused naming it and the table.
- `ads targeting interest|place <words>`: Meta's matches from `/search?type=adinterest` (`<id> <name>, audience <lower> to <upper>`) and `type=adgeolocation` (`<key> <name> (<type>, <country code>)`); several words join into one query. The names are for display, the ids go into a brief (entry 126).

## Campaigns from a brief (entry 126)

The brief is a JSON file in the project's repository (for example `marketing/ads/spring.json`) that the project's agent writes from the owner's words. Its path, and each picture path in it, is relative to the project's checkout and must stay inside it: an absolute path, a `..`, a symlink, a hard link or a folder is refused. Only known keys, at every level:

```json
{ "name": "spring", "objective": "OUTCOME_TRAFFIC", "special": [],
  "start": "2026-12-20", "end": "2027-01-03",
  "adSets": [{ "name": "warsaw", "budget": { "total": 500 }, "optimize": "LANDING_PAGE_VIEWS",
    "places": { "countries": ["PL"], "cities": [{ "key": "<id>", "name": "Warsaw" }] }, "age": [25, 45],
    "interests": [{ "id": "<id>", "name": "Yoga" }], "placements": ["facebook:feed", "instagram:stream"] }],
  "ads": [{ "name": "a1", "adSet": "warsaw", "text": "...", "headline": "...", "picture": "marketing/ads/a1.jpg",
    "link": "https://example.com/signup", "button": "SIGN_UP" }] }
```

- `objective`: `OUTCOME_TRAFFIC` (link clicks or landing page views) or `OUTCOME_AWARENESS` (reach); any other is refused naming these two. Each ad set's `optimize` must be a goal of the objective (`LINK_CLICKS`, `LANDING_PAGE_VIEWS`, `REACH`).
- `special` must be written out, `[]` for none; `start` and an `end` are always required, so the most the campaign can spend is known before it starts. Each ad set's `budget` is a `total` (Meta's `lifetime_budget`) or a `daily` one; `age` runs 13 to 65; `placements` is `"auto"` or a list of `<platform>:<position>`; interests and places carry Meta's ids, which `ads targeting` finds; each picture is a JPEG of at most 8 MB.
- The plugin sets each creative's `url_tags` itself: `utm_source=meta&utm_medium=paid&utm_campaign=<campaign>&utm_content=<ad name>`.

`ads create <brief path>` checks the brief, then the money against the account: the most the campaign can spend (each ad set's total, or its daily budget times its days) not above the piece's `capPerCampaign`; the cap not below the account's `min_campaign_group_spend_cap`; each daily share not below `min_daily_budget`; a refusal names the amounts. Then it creates, every object `PAUSED`: the campaign (`POST /act_<id>/campaigns` with `objective`, `special_ad_categories`, `status=PAUSED` and `spend_cap` set to `capPerCampaign`, so Meta itself stops the campaign at the cap), each ad set (budget, `start_time`, `end_time`, `targeting`, `optimization_goal`, `billing_event=IMPRESSIONS`, `bid_strategy=LOWEST_COST_WITHOUT_CAP`, `dsa_payor`, `dsa_beneficiary`), each picture (`POST /act_<id>/adimages`, its `hash`), each creative (`object_story_spec` with the Page, the piece's Instagram account and `link_data`, plus `url_tags`) and each ad. Each id goes into `.arthur/marketing-meta/ads/<project>/<campaign>/campaign.json`, written under a temporary name and renamed, the moment Meta returns it: a creation cut short (a throttle, a crash) is picked up by the next `ads create` of the same brief where it stopped, never creating anything twice. A brief changed after creation began is refused; the way out is `ads discard`, then `create` again.

`ads show <campaign>` reads every object back from Meta, not from the brief, and prints the campaign's status, objective and `spend_cap`, each ad set's budget, dates, targeting and optimization, each ad's text, headline, link with its UTM tags, button, picture and `preview_shareable_link`, and the key: `meta ads start <project>/<campaign>` with a 12-character hash of what Meta holds (the budgets, dates and targeting, the placements and optimization, each creative's text, headline, link, `url_tags`, button and image hash, and the campaign's `spend_cap`). Send the owner each picture with `arthur send --file <checkout>/<picture path>` and each preview link beside it.

`ads discard <campaign>` deletes a campaign never started (`DELETE /<campaign id>`) and removes the record; a started one is refused (pausing it for good comes with entry 128).

`ads start <campaign>` works as the writes below: without `--decision` nothing is sent and it prints the exact `arthur decision ask --kind outside --what '<key>' ...` line, exit 1. With `--decision <id>` the plugin reads everything back again and recomputes the hash, so a campaign changed on Meta since the owner's yes makes another key, which `decision.owner` refuses; it then refuses while the account has neither a spending limit nor `is_prepay_account` true (AR-D803: a prepaid account counts as limited by its balance), and only then sets the ads and ad sets `ACTIVE` while the campaign is still paused, and the campaign `ACTIVE` last, so nothing delivers half set up. Meta then reviews each ad. Each decision is used once, and a campaign already started, or not finished creating, is refused by name.

## Drafts

A draft is a post an agent writes before the owner decides on it: text, at most one picture and, with a picture, its alt text, for one or both networks. Drafts live in the plugin's own folder, `.arthur/marketing-meta/drafts/<project>/<n>/`, as `draft.json` and a kept copy of the picture, `picture.jpg`, each written under a temporary name and renamed; each network has its own state in the draft (`draft`, `scheduled`, `published`, `failed`, `unknown` or `missed`) with Meta's ids and links.

- `draft new --networks facebook,instagram --text-file <f> [--picture <jpeg>] [--alt <text>]` checks the picture first (a JPEG, at most 10 MB for Facebook and 8 MB when the networks include Instagram), then the alt text (only with a picture, one plain line: not empty, no line break or other control character, at most 1000 characters, the one alt text limit Meta's Graph API docs name, the Instagram container's `alt_text`; the Page photo upload's `alt_text_custom` names none), then the caption (2200 characters, 30 hashtags, 20 @tags), keeps a copy of the picture and answers `draft <project>/<n>`. An empty text with no picture is refused.
- `draft edit <n> [--text-file] [--picture] [--networks] [--alt]` rechecks everything, resets each network to `draft` and changes the draft's key, so an old decision no longer fits. `draft drop <n>` removes the draft. A draft that is `scheduled`, `published` or `unknown` on any network is neither edited nor dropped.
- `draft show <n>` prints the networks, each network's state with its ids and links, the kept picture's path, the alt text when the draft has one, the key hash and the text; `drafts` lists the project's drafts, one line each.

## Writing, on the owner's word alone

Every write is tied to a key: `meta <verb> <project>/<n>` and a 12-character sha256 of the networks, the text, the alt text (when the draft has one, so a draft from before alt existed keeps its hash), the picture's bytes and, for `schedule`, the UTC time (which the key also names: `meta schedule shop/3 2026-12-20T17:00Z 3f9a0c1d2b4e`); `unschedule` names the Facebook post id it deletes before the hash (`meta unschedule shop/3 <page id>_<post id> 3f9a0c1d2b4e`), so the yes deletes that post alone (AR0785); `delete` keys `meta delete <project>/<network>/<post id>`. Each post needs a new yes: an edit changes the key, and a post Meta refused goes out again only on a new yes.

Without `--decision` nothing is sent, and the command prints the exact line to ask the owner, then exits 1:

```
arthur decision ask --kind outside --what '<key>' --question '<what he decides>' --option '<the approval>' --project <p>
```

With `--decision <id>`, the plugin asks `decision.owner` whether the decision is the owner's own answer of kind `outside`, recorded in this project's own decision log (the ask's `--project <p>`, AR0785), picks the approval, is unused, and its key matches this exact text, alt text, picture, networks and time; only then does it call Meta, and the decision is used up whatever Meta answers (`arthur decision --help`). On Facebook:

- `publish <n>`: `POST /{page}/photos` with the picture as `source`, the text as `message` and the draft's alt text, when it has one, as `alt_text_custom`, a text only `POST /{page}/feed`; the network is recorded `published` with the post's id and link, and a draft that also names `instagram` keeps that network as a draft until entry 124.
- `schedule <n> --at <time>`: the same POST with `published=false` and `scheduled_publish_time`; Facebook publishes on its own at the time. `--at` is `YYYY-MM-DDTHH:MM` in the config's `timeZone`, or an ISO time with an offset, 10 minutes to 30 days ahead; a time in the past, under 10 minutes or over 30 days away is refused before any request and before the decision is touched.
- `unschedule <n>`: `DELETE /{id}` of the scheduled post, the id the key names: an id rewritten in `draft.json` after the yes changes the key and is refused before any request (AR0785); the draft is a draft again.
- `delete facebook <post id>`: `DELETE /{id}` of a published post, only one of the project's own Page (`<page id>_<post id>`): any other id is refused before the decision and before any request (AR0785); a draft that published that post becomes a draft again.

A post Meta refuses (errors 100, 324 and 368 among them) is recorded `failed` with Meta's line. A write Meta never answered (no answer in 30 s, an unreachable server, a redirect, an answer that is not JSON) is recorded `unknown` and never retried on its own: check `arthur meta posts` (or `scheduled`) before asking the owner again.

## Refused, and what each line says

Each refusal is one line, the token never in it:

- an expired or invalidated token (error 190, subcodes 463, 460, 458 among them): `instance <name>: the Page token in <variable> was refused (error 190/<subcode>) for <what>: <Meta's line>; renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md`; on an ads route the same line says `the ads token in <variable>` and its fix is the ads setup's token step;
- a removed permission (error 200 to 299 or 10): `instance <name>: may not read|write <what> (error <code>): <Meta's line>; the token lacks <permission>: grant it in Graph API Explorer, then renew it: ...`, naming the permission the call needs (a write's is `pages_manage_posts`);
- rate limiting (errors 4, 17, 32, 613 and 80004): `instance <name>: rate limited (error <code>) for <what>: wait about <n> minutes (estimated_time_to_regain_access), then try again: <Meta's line>`, the wait from the `X-Business-Use-Case-Usage` header, `wait a few minutes` when Meta sends none;
- a redirect: `instance <name>: <apiUrl> answered <what> with a redirect, which is not followed: the token goes only to the configured url`;
- no answer in 30 s, an unreachable server, or an answer that is not JSON, each named;
- a project without the piece: `project <name> has no marketingMeta.project({ page, instagram? }) in its file: add it to projects/<name>/project.config.ts`;
- a write whose decision `decision.owner` refuses prints that refusal as its own: another kind, another project's or an unused key, a decision in another project's log, answered by policy or by a recommendation, picking option 2, or used already;
- a draft, picture, alt text, caption, network, number, time or post id the sections above refuse, each named in the line; a brief's key, path, picture, objective, age, budget, placement or date the campaign section refuses, one line naming the brief and the first thing wrong; a money refusal names the amounts (the campaign's most, the cap, the account's minimums), never the token;
- an ads verb on a project whose piece has no `ads`: `project <name> has no ads in its marketingMeta.project(...): add ads: { account, capPerCampaign, payor, beneficiary } to projects/<name>/project.config.ts`; on an instance without `adsTokenEnv`, one line naming the option;
- an ads token without a permission (error 200 to 299 or 10) names it (`ads_read`, `ads_management`), the fix the ads setup's token step; error 270: one line saying the app has development access and the ads token's user must be admin of both the app and the ad account, or the owner switches to his own token (the doc page's ads setup);
- ad-account throttling (error 80004) is the rate-limit line above, with Meta's wait;
- an ad account in a currency outside the plugin's table (PLN, EUR, USD, GBP), named in one line;
- `ads start` on an account with neither a spending limit nor `is_prepay_account` true: one line naming the account and Billing (AR-D803); a campaign changed on Meta since the owner's yes: `decision.owner`'s own key refusal; a started campaign created, started or discarded again, a campaign not finished creating, and a broken `campaign.json`, each named.

Wrong usage prints the usage lines and exits 2. Exit code: 0 when the lines printed, 1 on a refusal or a write without `--decision`, 2 on wrong usage.

The plugin's options, the owner's one-time setup, the test post of entry 123 and the renewal steps are in [`../marketing-meta.md`](../marketing-meta.md).
