# arthur meta

Usage: `arthur meta status [--project <name>]`; `arthur meta posts [--network facebook|instagram] [--limit <n>] [--project <name>]`; `arthur meta scheduled [--project <name>]`. Comes with the `marketing-meta` plugin (spec/roadmap.md, entry 122). Answered without the model.

The `marketing-meta` plugin reads a project's Facebook Page and the Instagram account linked to it, through Meta's Graph API v27.0: the Page the project's piece, `marketingMeta.project({ instance?, page, instagram? })`, names, on the instance it names, else the unnamed one. Entry 122 only reads; drafts and every write to Meta (publish, schedule, unschedule, delete) come with entries 123 and 124, each only on the owner's recorded decision.

Who may run it: the coordinator for any project, a project's own agent (`agent:<p>`, a role agent `agent:<p>/<name>` too) only for its own project; another project's is refused (`arthur meta: the agent of project <p> may not read <q>: a project's agent reads its own project alone`). Inside a job the command is refused before it acts (`arthur meta: refused inside a job <id>: ...`), and a job's CLI reads no env file, so the token is not there either.

The token travels only in the `Authorization: Bearer` header, never as a query parameter; the one exception is `debug_token`'s own documented `input_token` parameter, the token being inspected, which goes over https to the configured `apiUrl` alone. A redirect is never followed, Meta's `paging.next` URL, which may hold the token, is never printed or followed, and every printed or failing line writes the token `[token]`.

## Reading

- `status`: three lines. First the token, from `debug_token`: `instance <name>: token valid|invalid (is_valid false), expires never|<day>, permissions all 6|missing <names>` (the 6 are the doc page's: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_contents`). Then `page: <name> (<id>)`, from `/{page}?fields=name,access_token,instagram_business_account`. Then `instagram: @<username> (<id>), posts left today: <left> of <total>`, the posts an Instagram account may still publish through the API in its rolling 24 hours (Meta's limit, 100), from `/{ig}/content_publishing_limit`; a project whose piece names no `instagram` gets `instagram: none in the project's piece; the Facebook Page alone`.
- `posts`: the latest published posts, one line each, `<network> <id> <time> <link> <first line of its text>`, the newest first, both networks together: Facebook from `/{page}/published_posts?fields=id,created_time,message,permalink_url`, Instagram from `/{ig}/media?fields=id,caption,timestamp,permalink`. `--network facebook|instagram` keeps one network; `--limit <n>` (1 to 100, default 10) how many lines. `no posts` when there is none. `--network instagram` on a project whose piece names no `instagram` is refused.
- `scheduled`: Facebook's scheduled posts, from the Page's `scheduled_posts` edge (`fields=id,message,scheduled_publish_time`), one line each, `facebook <id> <time> <first line>`, the time the UTC moment the post goes live; `no scheduled posts` when there is none. The Instagram slots Arthur keeps join this list once entry 124 saves them; until then Instagram has nothing scheduled through Arthur.

Before anything of Instagram is asked, the Page is read with `fields=access_token,instagram_business_account`: a Page with no linked Instagram account while the piece names one, or linked to a different account, is refused in one line naming both ids. The answer's own `access_token` is what later entries' writes use; it is never printed.

## Refused, and what each line says

Each refusal is one line, the token never in it:

- an expired or invalidated token (error 190, subcodes 463, 460, 458 among them): `instance <name>: the Page token in <variable> was refused (error 190/<subcode>) for <what>: <Meta's line>; renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md`;
- a removed permission (error 200 to 299 or 10): `instance <name>: may not read <what> (error <code>): <Meta's line>; the token lacks <permission>: grant it in Graph API Explorer, then renew it: ...`, naming the permission the call needs;
- rate limiting (errors 4, 17, 32 and 613): `instance <name>: rate limited (error <code>) for <what>: wait about <n> minutes (estimated_time_to_regain_access), then try again: <Meta's line>`, the wait from the `X-Business-Use-Case-Usage` header, `wait a few minutes` when Meta sends none;
- a redirect: `instance <name>: <apiUrl> answered <what> with a redirect, which is not followed: the token goes only to the configured url`;
- no answer in 30 s, an unreachable server, or an answer that is not JSON, each named;
- a project without the piece: `project <name> has no marketingMeta.project({ page, instagram? }) in its file: add it to projects/<name>/project.config.ts`.

Wrong usage prints the usage line and exits 2. Exit code: 0 when the lines printed, 1 on a refusal, 2 on wrong usage.

The plugin's options, the owner's one-time setup and the renewal steps are in [`../marketing-meta.md`](../marketing-meta.md).
