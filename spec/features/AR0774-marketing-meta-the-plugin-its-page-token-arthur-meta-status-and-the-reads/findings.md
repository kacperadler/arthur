# AR0774 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. `arthur plugin new` cannot run on this VPS: the develop plugin is not in the owner's config

- Kind: build
- Found by: 2026-12-13-worker-f5cd06ac (worker), 2026-12-13
- Where: `arthur.config.ts` (the owner's, on the VPS); `packages/develop/docs/commands/plugin.md:17`
- What: the worker prompt and `docs/commands/plugin.md` tell a job on a new plugin's ticket to run `cd <checkout> && node_modules/.bin/arthur plugin new <name> ... --root <worktree>`, but the checkout's `arthur.config.ts` does not load `develop()`, so the CLI answers `arthur: unknown command plugin`. This worker made the package with the real command through a throwaway config folder inside its worktree (a config loading orchestration, projects and develop, its home holding this job's record), then removed that folder.
- Suggestion: add `develop()` to the owner's `arthur.config.ts`, as `arthur.config.example.ts` shows; nothing else changes.
- Status: deferred (client summary)

## F2. `debug_token` puts the inspected token in the URL: the one documented exception to "never in a URL"

- Kind: security
- Found by: 2026-12-13-worker-f5cd06ac (worker), 2026-12-13
- Where: `packages/marketing-meta/src/meta-token.ts:15`
- What: roadmap 122 says the Graph client sends the token "in the Authorization header, never in a URL". Meta's own reference (https://developers.facebook.com/docs/graph-api/reference/debug_token/, read 2026-12-13) documents only `GET /debug_token?input_token=<the token being inspected>`, and says the parameter must be given; there is no documented body or header form for it. The client authenticates every call through the `Authorization: Bearer` header, sends `input_token` on this one route alone (over https to the configured `apiUrl` only), never prints a URL, and writes the token `[token]` in every printed or failing line; a test pins that `input_token` appears only on `/debug_token`. The doc pages name the exception.
- Suggestion: keep it; if the owner's smoke run (doc page step 6) shows Meta refuses `debug_token` under a Page token, the plan's fallback (read `/{page}` instead) removes the route and the exception with it.
- Status: deferred (client summary)

## F3. `fail()` hides only the instance token, not the Page `access_token` that `readPage` returns

- Kind: fix
- Found by: 2026-12-13-review-bd627866 (review), 2026-12-14
- Where: `packages/marketing-meta/src/graph-api.ts:33`
- What: A Meta error text that echoed the Page token would reach the thrown line unmasked. Printed output (`print`) does hide it. This is unlikely, since Meta does not echo tokens in error messages as far as I know.
- Status: deferred (client summary)
