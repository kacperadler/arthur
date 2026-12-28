# The marketing-meta plugin

A project's posts, reels and ad campaigns on its Facebook Page, the Instagram account linked to that Page and its ad account, through Meta's Graph API v27.0 (spec/roadmap.md, entries 122 to 129 and 133). Entry 122 reads: `arthur meta status|posts|scheduled` show the Page token's health, the published posts and the scheduled ones. Entry 123 adds drafts and Facebook's publish, schedule, unschedule and delete, each write only on the owner's recorded decision of kind `outside` (`arthur meta --help`). Entry 124 adds Instagram's, on the same keys and decisions: the picture goes up as an unpublished temporary Page photo whose own Meta URL the Instagram container reads, so Arthur exposes nothing, and since Instagram's API has no scheduling, `arthur run` publishes a kept slot when it is due. Entry 125 adds `arthur meta stats` (each post's reach and engagement) and the ads reads, `arthur meta ads status|targeting`, with the system user's ads token. Entry 126 adds the campaigns: `arthur meta ads create` builds one from a brief in the project's repository, every object paused, `ads show` prints it as Meta holds it, and `ads start` makes it live only on the owner's own decision for that exact campaign. Entry 127 adds `arthur meta ads stats`: each ad's numbers per day and since its start, beside the sign-ups the project's own command counts. Entry 128 changes a running campaign from the chat: `ads pause`, `resume`, `budget` and `end`, each only on the owner's decision for that exact change, `ads add` for a new paused ad, and `arthur run`'s hourly watch of the money spent against the lower of `capPerCampaign` and the campaign's `spend_cap` on Meta. Entry 129 judges the ads and proposes changes: `arthur meta ads report`, the phone command `/ads` and, with `ads.reportAt`, a daily report to the project's agent. Entry 133 adds reels: a short vertical video kept as a draft (`arthur meta draft new --kind reel`) and put on the Page as a Facebook Reel on the same decision, over the exact video and text, so no Reel is uploaded by hand. One instance per Meta app, named or unnamed; each holds a long-lived Page token in the variable its `tokenEnv` names, the ads token in its `adsTokenEnv`, so no token passes through a chat.

```ts
// arthur.config.ts
marketingMeta({
	instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }],
}),

// projects/shop/project.config.ts
export default [
	projects.project({ prefix: "SH", path: "../../shop" }),
	marketingMeta.project({ page: "134895793791914", instagram: "17841405822304914" }), // `instagram` left out: the Facebook Page alone
];
```

It needs the `projects` plugin, which sets up first.

## Options

- `instances`: the Meta apps, at least one, each `{ name?, tokenEnv, adsTokenEnv? }`, at most one without a name, each name once. `name` is the one a project's `marketingMeta.project({ instance })` gives: lowercase letters, digits and single dashes, from a letter. `tokenEnv` names the variable holding the long-lived Page token, `ARTHUR_MARKETING_META_TOKEN`, or `ARTHUR_MARKETING_META_<INSTANCE>_TOKEN` for a named instance (every plugin's env names start with its own prefix). `adsTokenEnv` names the variable holding the system user's ads token, `ARTHUR_MARKETING_META_ADS_TOKEN`, or `ARTHUR_MARKETING_META_<INSTANCE>_ADS_TOKEN` for a named instance; without it every `arthur meta ads` command is refused naming the option.
- `ads`: optional, `{ reportAt: "HH:MM" }`, the daily ads report in `core.timeZone`: one schedule entry (`marketing-meta.ads-report`), which needs the `schedule` plugin and runs in `arthur run`; each project with a campaign running gets it as a message to its agent (`arthur ads --help`). Left out: no daily report; `arthur meta ads report` and `/ads` give it on demand.
- `apiUrl`: the Graph API's address, default `https://graph.facebook.com/v27.0`; https anywhere, http on loopback only (`localhost`, 127.0.0.0/8, `::1`), the same check as telegram's, since elsewhere the token would cross the network in plain text. A test points it at its fake.
- `uploadUrl`: where a reel's video is uploaded (entry 133), default `https://rupload.facebook.com/v27.0`; the same check as `apiUrl`, and its path is the API version alone (`/v27.0`), else the load is refused. The upload URLs are built from its host and version (`video-upload/<version>/<video id>`), never taken from Meta's answer, so the bytes and the token go only to this host, the token as `Authorization: OAuth`. A test points it at its fake.

Each token travels only in the `Authorization: Bearer` header (a reel's upload, to `uploadUrl`'s host, `Authorization: OAuth`), never as a query parameter (the one exception: `debug_token`'s own documented `input_token`, the token being inspected); redirects are never followed and Meta's `paging.next` URL, which may hold a token, is never printed or followed. Every error line writes each token `[token]`.

## The owner's setup, once

Nothing here needs App Review or Business Verification for the owner's own Page and account ([permissions](https://developers.facebook.com/docs/permissions/)); a Business-type app has no Development/Live mode, and the owner, as its admin, has Standard Access to his own Page ([app types](https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/app-types), [access levels](https://developers.facebook.com/docs/graph-api/overview/access-levels/)).

1. Create a Meta app of type **Business** ([developers.facebook.com/apps](https://developers.facebook.com/apps)) and be its admin. The Page role needs the `CREATE_CONTENT` task.
2. In [Graph API Explorer](https://developers.facebook.com/tools/explorer/), get a user token with `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_contents`, `read_insights` and `instagram_manage_insights` (the two insights ones came with entry 125's post stats: a Page token issued before them must be re-issued the same way); exchange it for a long-lived one ([long-lived tokens](https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived/)), then read the Page token from `GET /me/accounts`. A long-lived Page token made this way has no expiration date.
3. Put the Page token in `.env` as `ARTHUR_MARKETING_META_TOKEN` (`ARTHUR_MARKETING_META_<INSTANCE>_TOKEN` for a named instance).
4. Add `marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }] })` to `arthur.config.ts`, and `marketingMeta.project({ page: "<page id>", instagram: "<IG user id>" })` to the project's file; `instagram` is optional, without it the project has a Facebook side only. The Page id is in the Page's About section; the IG user id comes from `GET /{page}?fields=instagram_business_account` in the Explorer.
5. Restart Arthur, then run `arthur meta status` (or `arthur doctor`): the token, its permissions, the Page's name and the Instagram username must all show.
6. Smoke run, before anything is built on top (entry 122's Done means): post one test post on the Page in Graph API Explorer with this app, look at it from a logged-out browser, then delete it; that proves a public post needs no App Review. The same run proves Meta takes the token in the `Authorization` header and `debug_token` called with the Page token.

## The owner's steps for entry 123, once

No new permission: `pages_manage_posts`, which every write uses, is already among the eight of step 2; `arthur meta status` must say `permissions all 8`. Then one test post, run by the owner himself (Arthur's tests never write to the real Meta):

1. Write a line into a file and make a draft: `arthur meta draft new --networks facebook --text-file /tmp/test-post.txt --project <p>`.
2. Run `arthur meta publish 1 --project <p>` without `--decision`: nothing is sent, and it prints the exact `arthur decision ask --kind outside ...` line. Run that line, answer it yourself (`arthur decision answer <id> --picked 1 --decided 'Test post' '<id> yes'` after saying `<id> yes` in your channel), then run the publish again with `--decision <id>`.
3. Look at the post from a logged-out browser, then delete it: `arthur meta delete facebook <post id> --project <p>`, with its own decision the same way.

## The owner's steps for entry 124, once

No new permission: `instagram_content_publish` and `instagram_manage_contents`, which Instagram's writes use, are among the eight of step 2; `arthur meta status` must say `permissions all 8` and show the Instagram account. Then one test post, run by the owner himself:

1. Make a draft with a picture (a JPEG of at most 8 MB; Instagram takes an aspect ratio of 4:5 to 1.91:1) and its alt text: `arthur meta draft new --networks instagram --text-file /tmp/test-post.txt --picture /tmp/test-post.jpg --alt '<what the picture shows>' --project <p>`.
2. Run `arthur meta publish 1 --project <p>` without `--decision`, ask and answer the line it prints as for entry 123, then run it again with `--decision <id>`. It prints `instagram: published <media id> <link>`.
3. The run's one question (entry 124's Done means): whether Meta takes its own URL of the unpublished temporary photo as the container's `image_url`. If the publish fails at the container (an error saying the media could not be fetched, or a container in `ERROR`), say so: the plugin then switches, on your word, to the project's agent putting the picture on the project's site first (for example with `arthur dokploy upload`) and passing its URL (`--picture-url`).
4. Look at the post from a logged-out browser, then delete it: `arthur meta delete instagram <media id> --project <p>`, with its own decision the same way.
5. While `arthur run` runs, make a second draft as in step 1 and schedule it 15 minutes ahead (`arthur meta schedule 2 --at <time> --project <p>`, with its decision): `arthur meta scheduled` lists the slot, and once it is due the project's agent gets the post's link. Delete it the same way.

## The owner's smoke run for entry 133, once

One real reel, published and deleted, before anything is built on it (entry 134). No new permission: `pages_manage_posts`, `pages_read_engagement` and `pages_show_list` are among the eight of step 2.

1. Put a short vertical MP4 (9:16, at least 540x960, 3 to 90 s, 24 to 60 fps) at `/tmp/test-reel.mp4` and a line into `/tmp/test-post.txt`, then run `arthur meta draft new --kind reel --networks facebook --video /tmp/test-reel.mp4 --text-file /tmp/test-post.txt --project <p>`.
2. Run `arthur meta publish <n> --project <p>` without `--decision`, ask and answer the line it prints as for entry 123, then run it again with `--decision <id>`. It prints `facebook: published reel <video id> <link>`. The run's two questions (entry 133's Done means): whether `rupload` takes `Authorization: OAuth <token>` (the upload fails if it does not), and whether the line carries the link (a reel's `permalink_url`); without one it carries the video id alone. Say what it printed.
3. Look at the reel from a logged-out browser, then delete it: `arthur meta delete facebook <video id> --project <p>`, with its own decision the same way.

## The owner's ads setup, once (entry 125)

Nothing here creates an ad or spends; `arthur meta ads status` and `arthur meta ads targeting` only read. The campaign commands came with entry 126, each ad's stats with entry 127, the changes with entry 128 and the report with entry 129 (their smoke runs below).

1. **Ad account.** Have an ad account in the Business portfolio, in PLN (or EUR, USD, GBP: the plugin's currency table), with a payment method added in Billing; Meta's API cannot add one, and without one "it will still be possible to create ads but these ads will get no delivery" ([ad account](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-account)).
2. **Account spending limit.** Set one in Billing (Meta's `spend_cap`: "When the amount is reached, all delivery stops"); the plugin never writes it, and Meta stops at it even when Arthur is down. A prepaid account that Meta gives no spending limit counts as limited by its funds (`is_prepay_account`, AR-D803): `ads status` shows a prepaid account's funds left, with a spending limit or without, as Meta's `funding_source_details` shows them, its control characters removed (AR0840). Meta's reference asks for the MANAGE task on the ad account to read that field; without it `ads status` says `prepaid funds unreadable: <the refusal>; in Business Settings assign the system user the ad account with the task that grants MANAGE` and the rest still shows, and `arthur doctor`'s account line is `missing:` with the same words (AR0841, AR0867): give the system user that task, no new token. Funds that could not be read for another reason (a dead token, Meta's rate limit) are `missing:` too, with that failure's own next step, and so is an answer with no funds in it (`missing: prepaid funds unknown: ...`).
3. **The app.** Add the Marketing API product to the app of step 1 above. That grants the default Limited access tier, no App Review ([authorization](https://developers.facebook.com/documentation/ads-commerce/marketing-api/get-started/authorization): "If your app is only managing your ad account, standard access to the `ads_read` and `ads_management` permissions are sufficient").
4. **The ads token.** In Business Settings create one system user and assign it the ad account (manage campaigns; for a prepaid account also the task that grants MANAGE, step 2), the Page (advertise, analyze) and the app; generate its token with `ads_management`, `ads_read`, `pages_show_list`, `pages_read_engagement` and `instagram_basic`, and put it in `.env` as `ARTHUR_MARKETING_META_ADS_TOKEN` (`ARTHUR_MARKETING_META_<INSTANCE>_ADS_TOKEN` for a named instance), named by the instance's `adsTokenEnv`. A system user token can be "Never expires", or a 60-day one ([system users](https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens)).
5. **The Page token for post stats.** A Page token from before entry 125 lacks `read_insights` and `instagram_manage_insights`: re-issue it as step 2 of the setup above says.
6. **The project's piece.** Add `ads` to the piece: `marketingMeta.project({ page, instagram?, ads: { account: "act_<id>", capPerCampaign: 600, payor: "<name>", beneficiary: "<name>", outcomes?: ["node", "scripts/signups.ts"] } })`. Meta requires `payor` and `beneficiary` for every EU audience ([ad set](https://developers.facebook.com/documentation/ads-commerce/marketing-api/reference/ad-campaign): "the `dsa_payor` and `dsa_beneficiary` fields are required").
7. **Check.** Run `arthur meta ads status` (or `arthur doctor`): the ads token's permissions, the account, its currency and time zone, the spending limit (a prepaid account's funds too) and what was spent, and the payment method must all show.
8. **Smoke run** (entry 125's Done means): one read with the system user's token, `arthur meta ads status`. If Meta answers error 270 (an app with development access whose token's user is not admin of both the app and the ad account), the plugin's way out, on your word, is your own long-lived user token in `adsTokenEnv`'s variable, renewed every 60 days after a notice 14 days ahead (the AR0773 plan's Option 2).

What stays yours, because Meta's API does not let an app do it or because Arthur leaves it to you: adding a payment method; the account spending limit (an app could set it, Arthur never does); assigning the system user to the account and the Page; an App Review for Full access; appealing a rejected ad.

## The owner's smoke run for entry 126, once

A real campaign on your own account, created paused, looked at, then thrown away: no money can move while everything is `PAUSED`, and nothing starts without your recorded yes (`arthur meta --help`, "Campaigns from a brief").

1. Have your project's agent write a small brief into the project's repository (the keys and limits are on the command's page), for example `marketing/ads/test.json` with one ad set, one ad and a tiny budget, then run `arthur meta ads create marketing/ads/test.json --project <p>`.
2. Run `arthur meta ads show <campaign> --project <p>`: every line comes back from Meta, each object `PAUSED`. The agent sends you each picture with `arthur send --file <checkout>/<picture path>` and each `preview:` link.
3. Open a preview link on your phone. This is the run's one question (entry 126's Done means): if the link does not open there, say so; the plugin then switches, on your word, to sending `generatepreviews`' `src` for each chosen placement's format instead (the AR0773 plan's third gap, Option 2).
4. Do not start it: run `arthur meta ads discard <campaign> --project <p>`, which deletes the never-started campaign on Meta and removes Arthur's record. Nothing was delivered and nothing was spent.

A campaign you do start (`ads start`, with the decision the ask line names) delivers only while the account has a spending limit, or is prepaid and so limited by its balance (AR-D803); Meta also holds the campaign's own `spend_cap`, your `capPerCampaign` of the day it was created, and stops it there even when Arthur is down. Raising `capPerCampaign` later does not move it.

## The owner's smoke run for entry 127, once

It checks the results Arthur counts against Ads Manager, so it needs a campaign that has delivered: run it a day after your first `ads start`.

1. Run `arthur meta ads stats <campaign> --project <p>`.
2. In Ads Manager, open the same campaign's ads, set the date range to the days of the first line, and compare each ad's amount spent, impressions, reach, link clicks, results and cost per result (for a reach ad set, the cost per 1,000 accounts reached) with the line since the start. Numbers of today still move; compare a past day's line when they differ. If a result or a cost differs on a past day, say which: it means the goal's mapping ([`commands/meta.md`](commands/meta.md), "The results") is wrong.
3. When the piece names `outcomes`, check that each `sign-ups <n>` matches what your project's own data says for that ad's `utm_content`, and that no line says `sign-ups unavailable`.

## The owner's smoke run for entry 128, once

Each change on a campaign of your own that is running. A resume and a raised budget let it spend within its cap, and `end` stops it for good, so use a test campaign with a budget you are willing to spend. Your project's agent runs each command without `--decision` first, asks you with the line it prints, and runs it again with your answer's id.

1. Start a small campaign with `arthur meta ads start <campaign> --project <p>` and its decision (make its brief as in the entry 126 run).
2. `arthur meta ads pause <campaign> <ad> --project <p>`, then `arthur meta ads resume <campaign> <ad> --project <p>`: Ads Manager, and `arthur meta ads stats <campaign> --project <p>`, show the ad paused, then not.
3. `arthur meta ads budget <campaign> <ad set> <a little more> --project <p>`: Ads Manager shows the new budget. Once the ad set has spent something, ask for a budget lower than the spend plus 10%: Meta refuses it, and the line says why. Say what it said, since Meta's reference gives no code for this refusal.
4. `arthur meta ads add <campaign> <ad set> --name <n> --text-file <f> --picture <jpeg> --link <url> --project <p>`, then `arthur meta ads show <campaign> --project <p>`: the new ad is there, `PAUSED`, with its preview link. Resume it on your yes, and watch Meta's review end in `arthur meta ads stats <campaign> --project <p>`.
5. `arthur meta ads end <campaign> --project <p>`: Ads Manager shows the campaign paused, and `arthur meta ads status --project <p>` says `ended`.
6. While `arthur run` runs, a campaign that reaches 80% of its limit, the lower of `capPerCampaign` and its `spend_cap` on Meta, sends you one notice, and at 100% one more, with the agent's proposal to end it. A test campaign shows this only when that limit is close to what it spends.

## The owner's smoke run for entry 129, once

It reads only, so nothing changes and nothing is spent. It needs a campaign that has delivered for 3 days or more.

1. Run `arthur meta ads report --project <p>`: each ad has a verdict or says what data it lacks. Check one ad's spend, impressions and days of delivery against Ads Manager, and its sign-ups against your project's own data.
2. Send `/ads` in the project's chat: the same report, cut to one message when it is longer.
3. Add `ads: { reportAt: "<HH:MM a few minutes ahead>" }` to `marketingMeta(...)` in `arthur.config.ts`, restart Arthur, and see that the project's agent sends you the report at that time; `arthur schedule` lists `marketing-meta.ads-report`.

## Renewal, only when the token dies

A long-lived Page token has no expiration date, but it still dies on a password change, a logout, the app's removal or a security event (error 190 with subcode 460, 458 or 463; [token errors](https://developers.facebook.com/docs/facebook-login/access-tokens/debugging-and-error-handling/)). Arthur tells the owner when that happens: while `arthur run` runs, the plugin reads `debug_token` once a day and sends a notice when a token is invalid, lacks one of the eight permissions, or ends within 14 days. Renewal is steps 2 and 3 above, nothing else; Arthur never holds the app secret. A dead ads token is renewed by generating the system user's token anew (the ads setup's token step).

## Refused at load

Each names the option, never the value it holds:

- `instances[0].tokenEnv: ARTHUR_MARKETING_META_TOKEN is empty or holds a space or a character outside ASCII, which a header cannot carry`;
- `apiUrl: expected an https URL, or an http one on loopback (localhost, 127.0.0.0/8, ::1), got ...`, and `uploadUrl:` the same, plus `uploadUrl: expected a URL whose path is the API version alone, such as https://rupload.facebook.com/v27.0, got ...`;
- `instances[1]: instances[0] has no name either; at most one instance is unnamed`; `instances[1].name: client is the name of instances[0] too`;
- a project's piece, naming the project and the helper: `project shop: marketingMeta.project(...): page is not a Facebook Page id: 1 to 20 digits`, `... instagram is not an Instagram account id: 1 to 20 digits`, `... its instance is not an instance of marketing-meta; marketing-meta's instances: (unnamed), client`, `... it names no instance and marketing-meta has no unnamed one; ...`, `... expected { instance?, page, instagram?, ads? }, each a string, ads an object`;
- a piece's `ads`, the same way: `... ads.account is not an ad account id: act_ then 1 to 20 digits`, `... ads.capPerCampaign is not a positive number in the account's currency`, `... ads.payor and ads.beneficiary are Meta's EU transparency names, each a non-empty string`, `... ads.outcomes is not a command: a list of at least one non-empty word`, `... ads.<key>: unknown key; keys: account, capPerCampaign, payor, beneficiary, outcomes`;
- `instances[0].adsTokenEnv: ARTHUR_MARKETING_META_ADS_TOKEN is empty or holds a space or a character outside ASCII, which a header cannot carry`, as the Page token's.

A variable that is not set refuses the start, naming the option and the variable, as for every plugin (`arthur config check`); inside a job, whose CLI reads no env file, the plugin is not loaded at all.

Who may run `arthur meta`: a project with its own agent (a `chat` in its `orchestration.project(...)`) has its Meta accounts used by that agent alone, the coordinator refused; a project without one is the coordinator's; the owner's own shell runs it for any project. The exact rule and each refusal line are on the command's page.

Its page, what `arthur meta --help` prints, is [`commands/meta.md`](commands/meta.md), with each read, each write and the owner's decision behind it, its output and its refusals.
