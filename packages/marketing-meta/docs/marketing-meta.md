# The marketing-meta plugin

A project's posts on its Facebook Page and on the Instagram account linked to that Page, through Meta's Graph API v27.0 (spec/roadmap.md, entries 122 to 124). Entry 122 reads: `arthur meta status|posts|scheduled` show the Page token's health, the published posts and the scheduled ones. Entry 123 adds drafts and Facebook's publish, schedule, unschedule and delete, each write only on the owner's recorded decision of kind `outside` (`arthur meta --help`); Instagram's writes come with entry 124. One instance per Meta app, named or unnamed; each holds a long-lived Page token in the variable its `tokenEnv` names, so no token passes through a chat.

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

- `instances`: the Meta apps, at least one, each `{ name?, tokenEnv }`, at most one without a name, each name once. `name` is the one a project's `marketingMeta.project({ instance })` gives: lowercase letters, digits and single dashes, from a letter. `tokenEnv` names the variable holding the long-lived Page token, `ARTHUR_MARKETING_META_TOKEN`, or `ARTHUR_MARKETING_META_<INSTANCE>_TOKEN` for a named instance (every plugin's env names start with its own prefix).
- `apiUrl`: the Graph API's address, default `https://graph.facebook.com/v27.0`; https anywhere, http on loopback only (`localhost`, 127.0.0.0/8, `::1`), the same check as telegram's, since elsewhere the token would cross the network in plain text. A test points it at its fake.

The token travels only in the `Authorization: Bearer` header, never as a query parameter (the one exception: `debug_token`'s own documented `input_token`, the token being inspected); redirects are never followed and Meta's `paging.next` URL, which may hold the token, is never printed or followed. Every error line writes the token `[token]`.

## The owner's setup, once

Nothing here needs App Review or Business Verification for the owner's own Page and account ([permissions](https://developers.facebook.com/docs/permissions/)); a Business-type app has no Development/Live mode, and the owner, as its admin, has Standard Access to his own Page ([app types](https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/app-types), [access levels](https://developers.facebook.com/docs/graph-api/overview/access-levels/)).

1. Create a Meta app of type **Business** ([developers.facebook.com/apps](https://developers.facebook.com/apps)) and be its admin. The Page role needs the `CREATE_CONTENT` task.
2. In [Graph API Explorer](https://developers.facebook.com/tools/explorer/), get a user token with `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish` and `instagram_manage_contents`; exchange it for a long-lived one ([long-lived tokens](https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived/)), then read the Page token from `GET /me/accounts`. A long-lived Page token made this way has no expiration date.
3. Put the Page token in `.env` as `ARTHUR_MARKETING_META_TOKEN` (`ARTHUR_MARKETING_META_<INSTANCE>_TOKEN` for a named instance).
4. Add `marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }] })` to `arthur.config.ts`, and `marketingMeta.project({ page: "<page id>", instagram: "<IG user id>" })` to the project's file; `instagram` is optional, without it the project has a Facebook side only. The Page id is in the Page's About section; the IG user id comes from `GET /{page}?fields=instagram_business_account` in the Explorer.
5. Restart Arthur, then run `arthur meta status` (or `arthur doctor`): the token, its permissions, the Page's name and the Instagram username must all show.
6. Smoke run, before anything is built on top (entry 122's Done means): post one test post on the Page in Graph API Explorer with this app, look at it from a logged-out browser, then delete it; that proves a public post needs no App Review. The same run proves Meta takes the token in the `Authorization` header and `debug_token` called with the Page token.

## The owner's steps for entry 123, once

No new permission: `pages_manage_posts`, which every write uses, is already among the six of step 2; `arthur meta status` must say `permissions all 6`. Then one test post, run by the owner himself (Arthur's tests never write to the real Meta):

1. Write a line into a file and make a draft: `arthur meta draft new --networks facebook --text-file /tmp/test-post.txt --project <p>`.
2. Run `arthur meta publish 1 --project <p>` without `--decision`: nothing is sent, and it prints the exact `arthur decision ask --kind outside ...` line. Run that line, answer it yourself (`arthur decision answer <id> --picked 1 --decided 'Test post' '<id> yes'` after saying `<id> yes` in your channel), then run the publish again with `--decision <id>`.
3. Look at the post from a logged-out browser, then delete it: `arthur meta delete facebook <post id> --project <p>`, with its own decision the same way.

## Renewal, only when the token dies

A long-lived Page token has no expiration date, but it still dies on a password change, a logout, the app's removal or a security event (error 190 with subcode 460, 458 or 463; [token errors](https://developers.facebook.com/docs/facebook-login/access-tokens/debugging-and-error-handling/)). Arthur tells the owner when that happens: while `arthur run` runs, the plugin reads `debug_token` once a day and sends a notice when a token is invalid, lacks one of the six permissions, or ends within 14 days. Renewal is steps 2 and 3 above, nothing else; Arthur never holds the app secret.

## Refused at load

Each names the option, never the value it holds:

- `instances[0].tokenEnv: ARTHUR_MARKETING_META_TOKEN is empty or holds a space or a character outside ASCII, which a header cannot carry`;
- `apiUrl: expected an https URL, or an http one on loopback (localhost, 127.0.0.0/8, ::1), got ...`;
- `instances[1]: instances[0] has no name either; at most one instance is unnamed`; `instances[1].name: client is the name of instances[0] too`;
- a project's piece, naming the project and the helper: `project shop: marketingMeta.project(...): page is not a Facebook Page id: 1 to 20 digits`, `... instagram is not an Instagram account id: 1 to 20 digits`, `... its instance is not an instance of marketing-meta; marketing-meta's instances: (unnamed), client`, `... it names no instance and marketing-meta has no unnamed one; ...`, `... expected { instance?, page, instagram? }, each a string`.

A variable that is not set refuses the start, naming the option and the variable, as for every plugin (`arthur config check`); inside a job, whose CLI reads no env file, the plugin is not loaded at all.

Who may run `arthur meta`: a project with its own agent (a `chat` in its `orchestration.project(...)`) has its Meta accounts used by that agent alone, the coordinator refused; a project without one is the coordinator's; the owner's own shell runs it for any project. The exact rule and each refusal line are on the command's page.

Its page, what `arthur meta --help` prints, is [`commands/meta.md`](commands/meta.md), with each read, each write and the owner's decision behind it, its output and its refusals.
