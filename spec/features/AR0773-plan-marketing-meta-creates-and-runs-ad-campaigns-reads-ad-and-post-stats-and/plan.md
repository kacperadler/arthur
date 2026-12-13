# AR0773 - Plan

- Job: 2026-12-13-plan-614690b9
- Planned at: 79a3703c04b7639018229352b0845ee74bd68472

## Approach

### What it can do and how it works

**What it adds.** Ads become part of the `marketing-meta` plugin that AR0770 builds. They show up as a subcommand, `arthur meta ads`, and as a post-stats command, `arthur meta stats`. Arthur sets up a project's campaign from a brief, reads each ad's numbers and each post's numbers, says which ads work, and proposes changes. Nothing that starts spending, and no change to a running campaign, reaches Meta without the owner's yes to that exact action. The owner never opens Ads Manager after the one-time setup.

**Left alone:**
- AR0770's posts, drafts and scheduling.
- AR0771's comments and messages.
- The core, orchestration, the channels and `spec/vision.md` (except the marketing-meta row that entry 122 adds, which gains the word "ads").

This plan adds no new decision kind. Every yes uses AR0770's `outside` kind (entry 123), with a key that starts `meta ads ...`, so the orchestration budget does not grow.

**This ticket's worker writes only `spec/roadmap.md`.** The code comes in the entries' own tickets. For the gaps under Not available directly, the plan follows the recommended options.

**What the owner does once.** Each step goes on `packages/marketing-meta/docs/marketing-meta.md`.
1. **Ad account.** He has an ad account in his Business portfolio, in PLN, with a payment method added in Billing. Meta's API cannot add a payment method. The ad account reference says: "If the account does not have a payment method it will still be possible to create ads but these ads will get no delivery" ([ad account](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account)).
2. **Account spending limit.** He sets one in Billing (Meta's `spend_cap`): "When the amount is reached, all delivery stops." The plugin never writes it, and `ads start` is refused while the account has none. Meta stops at that limit even if Arthur is down.
3. **The app.** He adds the Marketing API product to AR0770's Business app. That gives the default Limited access tier: "Automatically granted when you add the Marketing API product to your app" ([authorization](https://developers.facebook.com/documentation/ads-commerce/marketing-api/get-started/authorization)). The same page says: "If your app is only managing your ad account, standard access to the `ads_read` and `ads_management` permissions are sufficient." No App Review is needed.
4. **The ads token.** In Business Settings he creates one system user and assigns it:
   - the ad account (manage campaigns);
   - the Page (advertise, analyze);
   - the app.

   He then generates its token with `ads_management`, `ads_read`, `pages_show_list`, `pages_read_engagement` and `instagram_basic`, and puts it in `.env` as `ARTHUR_MARKETING_META_ADS_TOKEN`. Under the Limited tier only the owner can do this: "No Business Manager access to manage ad accounts, user permissions, and Pages." A system user token can be "Never expires", or a 60-day one ([system users](https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens)).
5. **The Page token for post stats.** He re-issues AR0770's Page token with two more permissions: `read_insights` ([Page insights](https://developers.facebook.com/docs/platforminsights/page): "`read_insights` permission") and `instagram_manage_insights` ([IG media insights](https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights)).
6. **The project's piece.** He adds `ads` to `marketingMeta.project({ page, instagram?, ads: { account: "act_<id>", capPerCampaign: 600, payor: "<name>", beneficiary: "<name>", outcomes?: ["node", "scripts/signups.ts"] } })`. Meta requires `payor` and `beneficiary` for every EU audience: "For ad sets targeting the EU ... the `dsa_payor` and `dsa_beneficiary` fields are required" ([ad set](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-campaign)).
7. **Check.** He runs `arthur meta ads status`. It shows the account, its currency and time zone, the spending limit and what has been spent, whether a payment method is on file (`funding_source`), and whether the token has each permission.

**What stays the owner's, because Meta's API does not let an app do it or because Arthur leaves it to him:**
- adding a payment method;
- the account spending limit (an app could set it, but Arthur never does);
- assigning the system user to the account and the Page;
- an App Review for Full access;
- appealing a rejected ad. [INFERENCE] I found no Marketing API call that appeals a review; I searched the docs index (`llms.txt`) and found none.

**Commands.** Every command takes `--project <name>`, is refused inside a job (as AR0770's are), and works only on the agent's own project.

| Command | What it does | Who may run it |
| --- | --- | --- |
| `arthur meta ads status` | The account, its currency and time zone, the spending limit and what has been spent, the payment method present or not, the token's permissions, the campaigns Arthur keeps and their state | any agent of the project |
| `arthur meta ads targeting <interest\|place> <words>` | Meta's matches with their ids and audience sizes (`/search?type=adinterest` and `type=adgeolocation`, [targeting search](https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/reference/targeting-search)) | alone |
| `arthur meta ads create <brief path>` | Checks the brief and the money, then creates the campaign, its ad sets, images, creatives and ads, all `PAUSED` | alone; nothing spends |
| `arthur meta ads show <campaign>` | The whole campaign as Meta holds it, read back: budget, dates, audience, placements, each ad's text, headline, link with UTM, button and picture, its preview link, and the key | alone |
| `arthur meta ads discard <campaign>` | Deletes a campaign that was never started | alone (Open question 1) |
| `arthur meta ads start <campaign> --decision <id>` | Starts it | **owner's yes** |
| `arthur meta ads stats [<campaign>] [--days n]` | Each ad's numbers, per day and since the start, with the project's sign-ups | alone |
| `arthur meta ads report [<campaign>]`, phone `/ads` | The verdict for each ad and the proposals, each with the exact command to run | alone |
| `arthur meta ads pause\|resume <campaign> <ad> --decision <id>` | Pauses or resumes one ad | **owner's yes** |
| `arthur meta ads budget <campaign> <ad set> <amount> --decision <id>` | Changes one ad set's budget | **owner's yes** |
| `arthur meta ads add <campaign> <ad set> --name <n> --text-file <f> --picture <jpeg> --link <url> [--headline] [--button]` | A new ad, created `PAUSED`; it starts later through `resume` with a yes | alone |
| `arthur meta ads end <campaign> --decision <id>` | Pauses the campaign for good | **owner's yes** |
| `arthur meta stats [--network facebook\|instagram] [--limit n]` | Each recent post's reach and engagement | alone |

Every command marked "owner's yes" works like AR0770's `publish`:
1. Run without `--decision`, it sends nothing and prints the exact line to ask with: `arthur decision ask --kind outside --what 'meta ads pause shop/spring/a2 <hash>' ...`.
2. With the decision id, the plugin re-reads the target from Meta, recomputes the hash and checks it against the key. It also checks that the decision is the owner's own answer, picked the approval, belongs to this project and has not been used. Only then does it call Meta.

Each decision is used once.

### Creating a campaign

**The brief** is a JSON file in the project's repository, for example `marketing/ads/spring.json`. The project's agent writes it from the owner's words. The plugin reads it with `JSON.parse`, so there is no Markdown parser. Its path must be inside the project's checkout, and a symlink is refused.

```json
{ "name": "spring", "objective": "OUTCOME_TRAFFIC", "special": [],
  "start": "2026-12-20", "end": "2027-01-03",
  "adSets": [{ "name": "warsaw", "budget": { "total": 500 }, "optimize": "LANDING_PAGE_VIEWS",
    "places": { "countries": ["PL"], "cities": [{ "key": "<id>", "name": "Warsaw" }] }, "age": [25, 45],
    "interests": [{ "id": "<id>", "name": "Yoga" }], "placements": ["facebook:feed", "instagram:stream"] }],
  "ads": [{ "name": "a1", "adSet": "warsaw", "text": "...", "headline": "...", "picture": "marketing/ads/a1.jpg",
    "link": "https://example.com/signup", "button": "SIGN_UP" }] }
```

- **Objectives.** `OUTCOME_TRAFFIC` (optimizing for link clicks or landing page views) and `OUTCOME_AWARENESS` (optimizing for reach). Others need a pixel or a lead form and are refused, naming the two allowed.
- **Budget.** Each ad set has one: a `total` (Meta's `lifetime_budget`) or a `daily` one. `end` is always required, so the most a campaign can spend is known before it starts. Meta itself requires an end for a total: "End time, required when `lifetime_budget` is specified."
- **Placements.** `"auto"` or a list of `<platform>:<position>` from [placement targeting](https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/reference/placement-targeting).
- **Age.** From 13 to 65 ([basic targeting](https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/reference/basic-targeting): "If used, must be 13 or higher", "must be 65 or lower").
- **Interests and places** carry Meta's ids, which `ads targeting` finds. Their names are only for display.
- **Pictures** are JPEG files of at most 8 MB ([ad creative](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-creative): "it should not exceed 8 MB").
- **`special`** must be written out. Meta requires it: "Businesses whose ads do not belong to a Special Ad Category must indicate NONE or send an empty array" ([campaign](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-campaign-group)).

**UTM tags.** The plugin sets them itself, so the project's count always matches the ads. The creative's `url_tags` ("query string parameters which will replace or be appended to urls clicked from page post ads") become `utm_source=meta&utm_medium=paid&utm_campaign=<campaign>&utm_content=<ad name>`.

**Creation**, in order. Every object is created `PAUSED`. Meta's ad page says "During testing, it is recommended to set ads to a `PAUSED` status".
1. The campaign: `POST /act_<id>/campaigns` with `objective`, `special_ad_categories`, `status=PAUSED` and `spend_cap` set to the piece's `capPerCampaign`. Meta describes `spend_cap` as "A spend cap for the campaign, such that it will not spend more than this cap".
2. Each ad set: `POST /act_<id>/adsets` with the budget, `start_time`, `end_time`, `targeting`, `optimization_goal`, `billing_event=IMPRESSIONS`, `bid_strategy=LOWEST_COST_WITHOUT_CAP`, `dsa_payor` and `dsa_beneficiary`.
3. Each picture: `POST /act_<id>/adimages` with `bytes`, which returns its `hash` ([ad images](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account/adimages)).
4. Each creative: `POST /act_<id>/adcreatives` with `object_story_spec`. It holds the Page, the piece's Instagram account, and `link_data` (`message`, `link`, `name`, `image_hash`, `call_to_action`), plus `url_tags`.
5. Each ad: `POST /act_<id>/ads` with the creative.

Each id goes into the campaign record as soon as Meta returns it. The record is `.arthur/marketing-meta/ads/<project>/<campaign>/campaign.json`, written under a temporary name and renamed. A creation cut short (a throttle, a crash) is picked up by the next `ads create` of the same brief from where it stopped, never creating anything twice. A brief changed after creation started is refused; the way out is `discard`, then create again.

**Shown to the owner, then started.**
1. `ads show` reads every object back from Meta, not from the brief, and prints it.
2. The agent sends each picture with `arthur send --file`, plus each ad's `preview_shareable_link` (a field of the [ad](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/adgroup)).
3. The key's hash covers what Meta holds:
   - the budgets, dates and targeting;
   - the placements and optimization;
   - each creative's text, headline, link, `url_tags`, button and image hash;
   - the campaign's `spend_cap`.
4. On `start` with the owner's decision, the plugin reads everything again and refuses if the hash differs. It then sets the ads and ad sets `ACTIVE` while the campaign is still paused, and the campaign `ACTIVE` last, so nothing delivers half set up.
5. Meta then reviews each ad: "When an ad is created, it will first go through ad review ... `PENDING_REVIEW`". `stats` and `report` show each ad's `effective_status`, and a `DISAPPROVED` ad gets one notice with `ad_review_feedback`.

### Stats

**Each ad**, from `GET /<campaign>/insights` ([insights](https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights), [fields](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account/insights)):
- Request: `level=ad`, with the fields `ad_id`, `ad_name`, `adset_id`, `spend`, `impressions`, `reach`, `frequency`, `inline_link_clicks`, `inline_link_click_ctr`, `cost_per_inline_link_click`, `actions`, `cost_per_action_type` and `optimization_goal`.
- Per day: `time_increment=1` ("the number of days from 1 to 90") over `time_range`.
- Since the start: a second call with `time_increment=all_days`, because reach cannot be added up day by day.
- The results the ad set optimizes for: [INFERENCE] the entry of `actions` matching its goal (`link_click`, `landing_page_view`), and the `reach` field for reach. The field table's wording does not tie them together, so entry 127's fake shapes file names this mapping and its smoke run checks it against Ads Manager.
- Days are in the ad account's time zone (`timezone_name`), which `status` prints.

**Each post**, with AR0770's Page token:
- Facebook: `GET /<post id>/insights?metric=post_total_media_view_unique,post_media_view,post_reactions_by_type_total,post_clicks`. The old `post_impressions*` metrics are gone. Meta's [deprecated metrics](https://developers.facebook.com/documentation/pages-api/platforminsights/page/deprecated-metrics) page lists "`post_impressions_unique* (Alternative: post_total_media_view_unique)`".
- Instagram: `GET /<media id>/insights?metric=reach,views,likes,comments,shares,saved,total_interactions`. `impressions` is "deprecated" for media created after July 2, 2024 ([IG media insights](https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights)).

**The project's outcome.** When the piece names an `outcomes` command, the plugin runs it:
- with `execFile`, no shell;
- in the project's checkout;
- with only `PATH` and `HOME` in its environment;
- with `--since <date> --until <date>` added, and a 60 s limit.

It must print one JSON object, `{ "<utm_content>": <whole number>, ... }`. Anything else makes the sign-ups "unavailable", with the command's first line shown, and never a guess. [INFERENCE] The owner's first project has no such command yet. Its agent adds one in that project's own ticket, from the UTM tags its sign-ups already store.

### Judging

`ads report` compares the ads within one ad set, which share an audience and a budget. The numbers are constants in the plugin, its doc page states them, and Open question 2 asks about them.

- **Least data before it judges:** at least 3 days of delivery, at least 1,000 impressions, and a spend of at least twice the ad set's current cost per outcome, so an ad with none has had the money for two. Below that the ad is "too early", with the numbers it lacks.
- **The number compared:** cost per sign-up (spend divided by sign-ups) when the project gives an outcome command; otherwise cost per result for the ad set's goal, and the report says "by Meta's results only".
  - When the command exists but fails, no ad is called good or weak that day, so cheap clicks alone never make an ad good.
- **Verdicts:**
  - good: at most 0.8 times the ad set's median;
  - weak: at least 1.5 times the median, or no sign-ups after twice the ad set's cost per sign-up;
  - otherwise middling.
  - Notes on any ad: frequency above 3 ("seen too often"), CTR below 0.5%.
- **Proposals, each with its reason in numbers and its exact command:**
  - **pause a weak ad**, only while its ad set keeps at least one other running ad. Meta keeps the budget on the ad set, so pausing an ad moves its share to the others; that is what "move budget between ads" means here.
  - **move budget between ad sets** when one's cost per sign-up is at most two thirds of another's: 20% of the weaker one's remaining budget goes to the stronger one, and the total stays the same.
  - **a new ad** with a new text or picture when an ad set would be left with one running ad. The agent writes it, and `ads add` creates it paused.
  - **end the campaign** when every judged ad is weak, or the spend reached the cap.

  The plugin never proposes a resume; the agent or the owner can ask for one.

### Money

- **The cap:** `capPerCampaign`, in the account's currency, in the project's piece. That file is the owner's, Git ignores it, and it is read at load.
- **Checked before every `create` and `budget`:**
  - The most the campaign can spend (each ad set's total, or its daily budget times its days, plus what was spent before the change) must not exceed the cap.
  - The cap must not be below Meta's `min_campaign_group_spend_cap`, and each daily share must not be below the account's `min_daily_budget`.
  - Any refusal names the amounts, never the token.
- **Meta's own stops:**
  - Each campaign carries `spend_cap` equal to the cap, so Meta stops it there.
  - The account spending limit, set by the owner, stops everything.
  - Meta limits a budget lowered after spend: "the new value must be at least 10% greater than the current amount spent", and "the budget is only allowed to change 4 times per hour" ([rate limiting](https://developers.facebook.com/documentation/ads-commerce/marketing-api/overview/rate-limiting)). Such a refusal is shown with Meta's line.
- **When spend passes the cap:** `start()` checks each running campaign's spend every hour (one read).
  - At 80% of the cap: one notice.
  - At 100% or more: one notice, plus a `coordinator-message` to the project's agent proposing `ads end`.
  - Arthur changes nothing on Meta by itself (Open question 3).
- **Currency:** amounts become Meta's minor units by the account's currency. Only currencies in the plugin's own table (PLN, EUR, USD, GBP) are accepted, and any other is refused.

### When it runs

- `ads.reportAt` (for example `"09:00"`) registers one daily entry through `schedule.register`, with `run`: the plugin's own code, as docker's sweep does.
- For each project with a running campaign, the entry emits `coordinator-message` `{ project, text }`. The text holds the report and the instruction to send it to the owner and ask each proposal as an `outside` decision. Entry 86 routes it to the project's agent.
- On demand: `arthur meta ads report`, and the phone command `/ads [project]`, which replies with the report without a model.

### Roadmap entries this plan adds

AR0770's worker writes 122 to 124 and the Later entry 125. This plan's worker replaces that Later 125 with five entries in `## Marketing (Meta)`, 125 to 129. They follow AR0770's code entries:
- 125 may start once 122 is merged;
- 126 needs 123, which brings the `outside` kind;
- none needs 124 (Instagram publishing).

AR0771's comments stay unnumbered, planned after 124.

| Entry | Delivers | Depends on | Lines |
| --- | --- | --- | --- |
| 125. Ads: the account, its token, reads, and post stats | `adsTokenEnv`, the piece's `ads`, `ads status`, `ads targeting`, `arthur meta stats`, doctor lines for both tokens' permissions, setup steps on the doc page, the fake Marketing API's shapes file and its drift test | 122 | ~120 |
| 126. Ads: a campaign from a brief, created paused, shown, started on the owner's word, and the cap | the brief check, `create` (resumable), `show`, `discard`, `start`, the key and hash, the cap checks, the campaign `spend_cap` | 125, 123 | ~250 |
| 127. Ads: each ad's stats and the project's outcome | `ads stats` per day and since the start, the outcomes command | 126 | ~120 |
| 128. Ads: changes on the owner's word, and the money watch | `pause`, `resume`, `budget`, `add`, `end`, the hourly spend check and its notices | 127 | ~150 |
| 129. Ads: judging, proposals, the daily report and `/ads` | `ads report`, the verdicts and proposals, `ads.reportAt`, `/ads` | 128 | ~160 |

The line budget for `marketing-meta` goes from AR0770's 900 to about 1700 [INFERENCE: estimated by the size of dokploy, whose 815 lines hold more commands than these]. Each entry raises it by its own amount, recorded in its ticket.

## Not available directly
- **The ads token under the Limited tier.** Ad calls need a user or system user token; previews in particular say "provide a user access token, not a Page access token" ([previews](https://developers.facebook.com/documentation/ads-commerce/marketing-api/generatepreview)). Limited access allows "1 system user". The ad and creative pages also list error 270: "not allowed for apps with development access level ... Make sure that the access token belongs to a user that is both admin of the app and admin of the ad account". I could not confirm from the docs that a system user's token passes that check under the Limited tier.
  - Option 1: a system user token (non-expiring, or the 60-day kind with a renewal notice) - cost: the owner's Business Settings steps; risk: error 270, caught by entry 125's smoke run.
  - Option 2: the owner's own long-lived user token - cost: he renews it every 60 days after a notice 14 days ahead; risk: reports stop if he misses a renewal.
  - Option 3: Full access through App Review - cost: 500 calls in 15 days first, then review; risk: waiting, or a refusal.
  - Recommendation: Option 1. If entry 125's smoke run gets 270, it switches to Option 2 on the owner's word.
- **The Limited tier's rate limit.** "Your maximum score is 60", where "a read API call is equal to 1 point, and a write API call is equal to 3 points", and a throttled app is "blocked for 300 seconds". One campaign with 2 ad sets and 6 ads takes about 63 points to create.
  - Option 1: resumable creation (ids kept in the record; a throttle stops it with Meta's wait, and the next `create` continues) - cost: about 30 lines; risk: a campaign takes two runs, five minutes apart.
  - Option 2: pacing by the `X-Ad-Account-Usage` header - cost: about 40 lines; risk: the header's format, which I did not check.
  - Option 3: Full access - cost and risk as above.
  - Recommendation: Option 1. It also covers a crash halfway.
- **"Every ad as it will look" as an image.** Meta's previews return an `<iframe>` of a facebook.com page, and Arthur has no browser to turn it into a picture.
  - Option 1: send each ad's own picture, text, headline, link and button, plus its `preview_shareable_link` - cost: one field read; risk: [INFERENCE] the link may need the owner logged in to Facebook on his phone.
  - Option 2: the `src` of `generatepreviews` for each chosen placement's format (`MOBILE_FEED_STANDARD`, `INSTAGRAM_STANDARD`) - cost: one call per ad and format, 1 point each; risk: the same login question.
  - Option 3: a screenshot by a headless browser on the server - cost: a new binary and a doctor requirement; risk: upkeep, and a login inside that browser.
  - Recommendation: Option 1, with Option 2 as entry 126's fallback if its smoke run shows the link does not open on the owner's phone.

## Files
- `spec/roadmap.md` is the only file this ticket's worker changes.
  - **Order note.** One paragraph in the order notes, after AR0770's: Marketing ads (125 to 129, AR0773) follow AR0770's 122 to 124 on the owner's word of 2026-12-13. 125 needs 122, 126 needs 123's `outside` kind, and none needs 124. They replace the Later entry 125, which AR0772 was dropped in favour of this ticket. They need the schedule (39, 40) and project agents' routing (86), both merged. The line budget grows from 900 to about 1700, a raise each entry records in its ticket.
  - **Entries 125 to 129** under `## Marketing (Meta)`, each with Package (`marketing-meta`), Delivers, Done means with edge cases, Depends on, Size (a day each, 126 a day and a half), and Covers: none (new: AR0773). Each entry's Delivers holds what the Approach gives it, and its Done means holds these edge cases:
    - **125:** an ads token without `ads_management` or `ads_read` (error 200, the permission named); error 270; an account with no payment method, or no spending limit; a currency outside the table; a Page token without `read_insights` or `instagram_manage_insights`; a deprecated metric answered with Meta's invalid-metric error; throttling (17, 613, 80004, with Meta's wait in one line); a project without `ads` in its piece; `paging.next`, which holds the token, never printed or followed.
      - Smoke run: one read with the system user token, then Option 1 or 2 of the first gap.
    - **126:** a brief that is not JSON, or has an unknown key; a missing `end` or `special`; age outside 13 to 65; an objective not allowed; a picture over 8 MB or not a JPEG; a path outside the checkout, or a symlink; a total over the cap; a cap below `min_campaign_group_spend_cap`; a daily share below `min_daily_budget`; a creation throttled halfway and resumed; the brief changed after creation began; `start` after something changed on Meta (a hash mismatch); a decision that is used, of another project, of another kind, answered by policy, or picking option 2; `discard` of a started campaign (refused).
      - Smoke run: the preview link on the owner's phone.
    - **127:** an ad with no delivery yet (all zeros, no division by zero); reach since the start asked for, never summed; the outcomes command failing, timing out, printing non-JSON or a negative count; a `utm_content` no ad has; a day that crosses the account's time zone.
      - Smoke run: the result mapping against Ads Manager.
    - **128:** a budget lowered below 110% of spend (Meta's line); a fifth budget change within an hour; a budget that would pass the cap; `resume` of an ad Meta disapproved; `end` of an ended campaign; spend at 80%, at 100% and above it, each told once; the hourly check while Meta does not answer.
    - **129:** an ad set with one ad (no comparison); every ad too early; outcomes unavailable (no verdicts that day); a campaign with no running ad; `/ads` with no campaign; a report longer than a message, cut with the command to read it whole.
  - **Later:** the Later entry 125 is removed, since 125 to 129 replace it.

## Risks
- **Money spent without the owner's yes.**
  - Everything is created `PAUSED`, and only `start` and `resume` with a decision make anything `ACTIVE`.
  - The key's hash covers what Meta holds, read back, so a change made between the show and the yes is refused.
  - Three stops hold even when Arthur is down: the cap is Meta's own `spend_cap` on each campaign, the account limit is the owner's, and `start` is refused without that limit.
- **An ad called good on cheap clicks.** With an outcome command present, a failed count means no verdict that day. Without one, the report says "by Meta's results only".
- **The token leaks.**
  - It travels only in a header, as in AR0770, and redirects and `paging.next` are not followed.
  - The outcomes command gets only `PATH` and `HOME`.
  - Every command is refused inside a job.
  - [INFERENCE, as in AR0770] that the header works; entry 125's smoke run proves it.
- **A campaign half created.** Every id is kept the moment Meta returns it, and a repeated `create` continues where it stopped, so nothing is created twice. `discard` removes a campaign that never started.
- **Meta changes metrics.** Page Insights has already lost `post_impressions*`. The fake's shapes file names each source page and date, and its drift test (as `packages/dokploy/test/fake-shapes.test.ts`) catches a shape that no longer matches.
- **Development tier wording.** Meta calls Limited access "For development only. Not for production apps running for live advertisers." The owner advertises only on his own account, which the same page allows ("If your app is only managing your ad account, standard access ... are sufficient"). After 500 calls, Full access is one click with no App Review of the ads.
- **Line budget.** About +800 lines on top of AR0770's 900, stated per entry so no raise hides inside another.

## How to test
- **Setup, what Meta keeps the owner's, with the pages quoted and linked:** Approach, "What the owner does once", and Not available directly, checked by the plan review. Entry 125's smoke run proves the token and the permissions.
- **Creating from a brief, created paused, shown whole, started only on his yes:** entry 126's Done means. Tests against the fake host and a fake Marketing API in Meta's documented shapes: every object `PAUSED`, the hash refusal, and the decision refusals reusing AR0770's `outside` tests in `packages/orchestration/test/decision-use.test.ts`.
- **Stats for ads and posts:** entries 125 and 127, with their edge cases, and the shapes file naming each metric's page.
- **Judging:** entry 129's tests, a table of ads at each threshold: exactly 3 days, 999 and 1,000 impressions, 0.8 and 1.5 times the median, outcomes unavailable.
- **Improving, each change on his yes, with AR0770's kind:** entry 128's tests; no new kind in `KINDS`.
- **Money:** entries 126 and 128, covering the cap at create and at a budget change, `spend_cap` sent on the campaign, and the 80% and 100% notices once each.
- **When it runs:** entry 129's test of `schedule.register` with `run`, as `packages/manage/test/cleanup.test.ts` does it, and of `/ads` through `commands.route`.
- **Done means 2 (the entries, their order and the budget):** the worker's `spec/roadmap.md` diff holds 125 to 129, the order note and the budget line. The Later 125 is gone.
- **Done means 3 (only `spec/roadmap.md`):** the worker's diff. A throwaway run of `parseRoadmap` and `joinBoard` from `site/scripts/roadmap.ts` over `spec/roadmap.md` and `spec/build.json` confirms that 125 to 129 are unique and each sits under a section. Then `npm test` once, with a `timeout` of 1800.
- **Done means 1 (approved by the owner):** the decision the coordinator records with `arthur decision ask --kind plan --ticket AR0773`, answered by his message naming its id.

## Open questions
- The Goal says the campaign is "created paused, then shown" before his yes, and the Scope puts "any change on Meta ... without the owner's yes" out. Is it fine that Arthur creates a paused campaign and new paused ads, and deletes a never-started one, without asking? Nothing in them spends or is seen. The plan assumes yes.
- Are these the numbers you want before Arthur judges an ad and calls it good or weak?
  - Before judging: 3 days, 1,000 impressions, and spend of twice the cost per sign-up.
  - Good: at most 0.8 times the ad set's median cost per sign-up.
  - Weak: at least 1.5 times the median.
  - Budget move: 20% of the weaker ad set's remaining budget.
- When spend passes the cap, Meta's campaign `spend_cap` stops delivery and Arthur only tells you and proposes `end`. Do you want Arthur to pause on its own instead, without asking?
- Is about 1700 lines the budget you want for `marketing-meta` (AR0770's 900 plus about 800 for ads and stats)?