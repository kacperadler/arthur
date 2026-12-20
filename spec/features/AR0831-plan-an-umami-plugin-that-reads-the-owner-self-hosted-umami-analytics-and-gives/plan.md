# AR0831 - Plan

- Job: 2026-12-20-plan-0f82a391
- Planned at: 8c9d9b23f4379c1fc40b36e92e4a61729f38565d

## Approach

This adds a new read-only plugin, `umami` (`packages/umami/`), with one command, `arthur umami`. It reads the owner's Umami (its address in the owner config, `arthur.config.ts`) and gives the coordinator and each project's agent small, ready-made numbers. Arthur never writes to Umami and never listens on a port. The plugin copies the patterns of `dokploy` and `marketing-meta`: named instances, the key in an `...Env` variable, a project piece, `doctor` lines, and the "who may run it" check of `arthur meta`. The core, the uptime plugin, stats, dokploy and marketing-meta stay as they are. Outside the package only text files change: orchestration gets one line in each of two role files and one section in the morning-report procedure, plus the docs.

This ticket writes only this `plan.md`. Once the owner approves it, the coordinator creates tickets T1 to T4 below, in that order. The plan follows the recommendation under Not available directly: a view-only Umami user.

**1. Sign-in: an Umami API key. No username or password, and nothing to renew.**

What the instance shows without credentials (read-only, measured 2026-12-20):
- `GET /api/heartbeat` answered `200 {"ok":true}`.
- `GET /api/config` answered `{"cloudMode":false,"privateMode":false,"sessionDeletionEnabled":true,"telemetryDisabled":false,"updatesDisabled":false}`, so it runs in self-hosted mode.
- `GET /api/me` and `GET /api/websites` answered `401 {"error":{"message":"Unauthorized","code":"unauthorized","status":401}}`.
- `GET /api/auth/login` and `GET /api/auth/verify` answered 405: they take POST only.
- `GET /api/version` answered 404.
- `http://…/api/heartbeat` answered 301 to https.

Which version it runs:
- One of the login page's JS chunks (`/_next/static/chunks/3ab7ogxy9qu6h.js`) holds the constant `"3.4.1"` beside `"https://github.com/umami-software/umami"`. So the server runs **Umami v3.4.1** (released 2026-10-23; the latest is v3.5.1, per the GitHub releases API).
- Another chunk holds the "API keys / Create API key" screens (`/me/api-keys`) and the two-factor sign-in screens.

What v3.4.1's source says (`src/lib/api-key.ts`, `src/lib/auth.ts` at tag v3.4.1, read 2026-12-20):
- An API key is `umami_` followed by 32 letters and digits. It is sent as `Authorization: Bearer <key>`.
- Keys are on whenever `CLOUD_MODE` is off, which matches `cloudMode:false` above.
- A key may not call `/api/auth`, `/api/2fa`, `/api/users`, `/api/admin`, `/api/me/password` or `/api/me/api-keys`.
- Keys came with v3.4.0: `src/app/api/me/api-keys` is 404 at v3.3.1 and 200 at v3.4.0.
- docs.umami.is "Authentication" (read 2026-12-20) says the same: on a self-hosted server API keys are recommended, "they don't expire and can be revoked individually". Login with a password returns only a `partialToken` when the account has 2FA on, and then needs a 6-digit code.

Decision:
- `tokenEnv` holds an API key. A value that does not start with `umami_`, or holds a character a header cannot carry, stops the load: `instances[0].tokenEnv: ARTHUR_UMAMI_TOKEN does not hold an Umami API key (umami_…)`. The message never shows the value.
- The key never expires, so there is no login flow, no token refresh and no 2FA code to deal with.
- The key lives only in the memory of the CLI process. It is sent only to the configured `<url>/api/…`, with `redirect: "error"` as in `dokploy-api.ts` `call`, and only by GET.
- Every printed or error line replaces the key with `[token]`. Nothing is written to disk.

How the owner sets it up (no secret ever goes through a chat):
- Create the key (see the recommendation under Not available directly).
- Put the line `ARTHUR_UMAMI_TOKEN=umami_…` into `~/.config/arthur/.env` on the server (`core.envFile`, `packages/core/docs/core.md`).
- Add `umami({ instances: [{ url: "https://analytics.example.com", tokenEnv: "ARTHUR_UMAMI_TOKEN" }] })` to `arthur.config.ts`. That file is not in the repository (`git ls-files` lists only `arthur.config.example.ts`), so the owner or the coordinator adds it after T1 merges.
- Run `arthur config check`, then `arthur doctor`.
- A second Umami server later would be a named instance with `ARTHUR_UMAMI_<NAME>_TOKEN`.

**2. What it reads, and the commands.**

A project file names its site with `umami.project({ instance?, website: "<uuid>" })`. The id must be a UUID, and the instance must exist, as dokploy's `piece` checks. Commands, all GET, each output only a few lines:
- **`arthur umami sites`**
  - Reads `GET /api/websites?includeTeams=1&pageSize=100`, plus `GET /api/me/teams` and `GET /api/teams/{id}/websites` for each team.
  - Why the team routes: in v3.4.1 `includeTeams` lists only the teams the user owns or manages (`getAllUserWebsitesIncludingTeamAccess`). A view-only team member sees team websites only through `/api/teams/{id}/websites`, which needs only membership (`canViewTeam`).
  - Prints one line per website: id, name, domain, and the project that names it or `no project`. This is how the owner finds the id for a project file.
- **`arthur umami stats [--days n | --from YYYY-MM-DD [--to YYYY-MM-DD]] [--compare prev|yoy]`**
  - Reads `GET /api/websites/{id}/stats`, which always includes `comparison`.
  - Prints visitors, visits, pageviews, bounce rate (bounces / visits), and average visit length (`totaltime` / visits; `totaltime` is in seconds per the docs). Each value comes with its change in percent against the comparison period.
- **`arthur umami metrics <type> [range] [--limit n]`**
  - Reads `GET /api/websites/{id}/metrics?type=…` and prints the top rows, `x` and `y`. Default 10 rows, at most 50.
  - Types: `path entry exit title referrer domain channel event tag hostname country region city browser os device screen language utmSource utmMedium utmCampaign utmContent utmTerm`.
  - `event` is the events view (custom events by name).
  - `distinctId` and `query` are refused (see point 6).
- **`arthur umami pageviews [range] [--unit day|month]`**
  - Reads `GET /api/websites/{id}/pageviews` and prints one line per bucket: date, pageviews, sessions.
  - Every bucket of the range gets a line, 0 where Umami gives none [INFERENCE: v3.4.1 groups only buckets that have events; T3's fake answers both ways].
  - At most 62 lines; a longer range asks for `--unit month`.
- **`arthur umami report`**: point 4.

Ranges:
- The default is the last 7 whole days up to yesterday.
- Days are read in `core.timeZone` (`host.clock.timeZone`). They are sent as `startAt` and `endAt` in ms, together with `timezone=<core.timeZone>`.
- `--to` may be today (a part day). The range may not be in the future and may be at most 366 days.
- Only parameters that v3.4.1's `withDateRange` takes are used: the docs' `period` parameter is not in v3.4.1's `src/lib/schema.ts`.

Outside text:
- Text from Umami (paths, titles, referrers, event names) is data. Control characters are removed, as dokploy's `text()` does, and each value is cut at 120 characters.

Commands and project:
- `--project <name>` comes from the core (`CommandInput.project`). A project with no piece is refused, naming `projects/<p>/project.config.ts`.

**3. Who uses it.**
- **The owner's shell:** any project, every command.
- **The coordinator:** any project, every command. This differs from `arthur meta`, which refuses the coordinator on a project with its own agent: here everything is a read, and the morning report spans all projects.
- **A project's agent (`agent:<p>`, role agents `agent:<p>/<name>` too):** only `<p>`. `sites` is refused (it lists every website), and `report` shows only `<p>`'s line. This uses the `actor` check of `meta-command.ts` (`/^agent:([^/]+)/`), copied, since a plugin imports no other.
- **Jobs:** refused. The command has no `inJob`, so `cli.ts` refuses it inside a job. A job's CLI reads no env file (`resolveEnv`, `inJob`), so the key is never in a job. A job that needs numbers gets them in its task from the coordinator (Open questions).
- **Context:** a `coordinator.context` line tells the coordinator and each agent that `arthur umami --help` exists. It makes no network call, since the context is built every turn.
- **Roles:** one line in `roles/coordinator.md` and one in `roles/project.md`, like the existing `arthur meta` lines.

**4. The analysis.**

Code does only the arithmetic:
- `arthur umami report` prints one line per project with a piece. It compares the last whole week (Monday to Sunday) with the week before: visitors and pageviews with their change in percent, plus the top page and the top referrer.
- `DROP` is printed when visitors fell by 30% or more and the week before had at least 50 visitors.
- `NO DATA` is printed when the week had 0 visitors and the week before had some, which suggests the tracking script is gone.
- The thresholds are constants on the command's doc page.
- There are 3 calls per project, run in parallel, each under `timeoutSeconds`.

The morning report:
- `morning-report.md` gets a seventh section, "Traffic": on a Monday, by the context's `## Time`, the lines of `arthur umami report`.
- It is left out on other days, and when the command prints `unknown command umami`.

What stays the agent's judgement:
- Why it dropped: an outage the uptime plugin reported, a campaign that ended, the season, a tracker removed.
- Whether to dig deeper with `metrics` and `pageviews`, and what to suggest.

No timer of its own and no notice: the morning report is the one push to the owner.

**5. Network.**
- The `url` check is copied from `dokploy-options.ts`: https to any host; http only on loopback, a private address or Tailscale (`*.ts.net`, 100.64.0.0/10); no user, query or fragment.
- The owner's url is https. Its http address redirects to https (measured), and a redirect is never followed.
- Arthur is the client only: nothing listens, no webhook, and `/api/send` (where sites send their visits) is never called.

**6. Left out.**
- Every write to Umami: websites, users, teams, reports, shares, API keys. The client has no method but GET, and a test holds that.
- Session replays and heatmaps (`/replays`, `/heatmaps`, `/recorder`).
- Single visitors: `/sessions`, `/session-data`, `/sessions/{id}/activity`, `realtime`, `export`.
- `distinctId` (a custom visitor id) and `query` (raw URL query strings, which may hold emails or tokens).
- Event properties (`/event-data`).
- Funnels, journeys, retention, revenue.
- Cloud mode, and password login.

Each is under Open questions where the owner may want it later.

## Not available directly

- **A read-only API key.** A v3.4.1 key has only a `name` and carries all the rights of its user (`src/app/api/me/api-keys/route.ts` POST, `createApiKey`). A view-only user (`ROLE_PERMISSIONS["view-only"]: []`, `src/lib/constants.ts`) sees a website only if it owns it or shares a team with it (`canViewWebsite`, `src/permissions/website.ts`). So read-only needs a setup step in Umami that Arthur cannot do.
  - Option 1: the owner creates user `arthur` with role "View only", adds it with the team role "View only" to a team that holds his sites (moved there with the website's Transfer), signs in as `arthur` and creates the key - cost about 10 minutes in Umami, and the sites move into a team; risk: none for Arthur. The menu names are [INFERENCE] from the v3.4.1 UI strings (`label.api-keys`, `create-api-key`, the `transfer` route), not clicked.
  - Option 2: a key of the owner's own admin user, with Arthur sending only GET - cost none; risk: a leaked key can delete websites and users.
  - Option 3: a share link token (`x-umami-share-token`) - cost: one share per site, and a different auth path in the client; risk: share tokens are meant for public dashboards, and their sections limit what can be read.
  - Recommendation: Option 1. `arthur doctor` shows the key user's role (`GET /api/me`), so Option 2 stays visible.

## Files

- `spec/features/AR0831-plan-an-umami-plugin-that-reads-the-owner-self-hosted-umami-analytics-and-gives/plan.md`: this plan. It is the only file this ticket changes.
- T1:
  - Made by `arthur plugin new umami --budget 650`: `packages/umami/package.json` (no dependencies), `src/umami.ts`, `test/umami.test.ts`, `docs/umami.md`. It also adds `umami: 650` to `BUDGETS` in `test/structure.test.ts` and the package to `package-lock.json`.
  - New:
    - `src/umami-options.ts`: option table, `instances`, `timeoutSeconds`, the url check; `./options` points there, as in dokploy's `package.json`.
    - `src/umami-api.ts`: the GET-only client and its errors.
    - `src/umami-doctor.ts`.
    - `src/umami-command.ts`: usage, the actor rule, `sites`.
    - `docs/commands/umami.md`.
    - `test/fake-umami.ts`, `test/umami-shapes.json`, `test/fake-shapes.test.ts`.
  - `docs/plugin-api.md`: add umami to the `doctor`, `coordinator.context`, `actor` and `projects` rows.
- T2:
  - `packages/umami/src/umami-range.ts`: days to `startAt`/`endAt` in `core.timeZone`.
  - `src/umami-command.ts`: `stats` and the who-may refusals.
  - `src/umami.ts`: the `coordinator.context` line.
  - `packages/orchestration/roles/coordinator.md` and `roles/project.md`: one line each.
  - Tests and both doc pages.
- T3: `packages/umami/src/umami-reads.ts` (`metrics`, `pageviews`), its tests, `docs/commands/umami.md`.
- T4:
  - `packages/umami/src/umami-report.ts`.
  - `packages/orchestration/roles/coordinator/morning-report.md` (section 7) and `packages/orchestration/docs/commands/coordinator.md` ("The morning report": seven sections).
  - `packages/orchestration/evals/morning-report/scenario.json`: a stub `^arthur umami`, so the eval does not depend on the weekday.
  - `spec/vision.md` (a row in the plugin table), `README.md` (a Features line), `arthur.config.example.ts`.
- Every ticket: `CHANGELOG.md`.

## Risks

- **The key leaks.**
  - It is held only in `.env`. A job never has it, since its CLI reads no env file.
  - It is masked as `[token]` in every printed and error line, never in a URL, and no redirect is followed.
  - A view-only user (Option 1) limits a leak to reads.
- **Prompt injection through analytics.** Page titles, referrers and event names come from anyone who visits a site. Control characters are removed, values are cut at 120 characters, and the role lines and doc page say Umami's text is data.
- **Docs ahead of the server.** docs.umami.is describes v3.5.x (it has `period`). The plugin uses only routes and parameters present in v3.4.1's source, and the shapes file names that tag. An Umami upgrade that changes a shape breaks the drift test only when someone records it again: `doctor` gives the first sign.
- **Dates across DST.** A range is local midnights in `core.timeZone`. A test covers 2026-03-29 and 2026-10-25 in Europe/Warsaw.
- **Big outputs.** Fixed caps: metrics at most 50 rows, pageviews at most 62 lines, sites `pageSize=100` with an "and N more" line, report one line per project.
- **Small-traffic noise.** `DROP` needs at least 50 visitors in the week before, and the cause stays the agent's judgement. The thresholds are an open question.
- **The morning report eval.** The new section is Monday-only, so the stub keeps the eval the same on every weekday.
- **Line budget.** About 650 lines over 7 source files, each in green. Estimates: T1 about 320, T2 about 150, T3 about 100, T4 about 80.

## How to test

- **Points 1 to 6 answered with evidence:**
  - Approach 1 to 6, from the commands run 2026-12-20 in this job: `curl` of `/api/heartbeat`, `/api/config`, `/api/me`, `/api/websites`, `/api/auth/login`, `/api/auth/verify` and `/api/version` on the owner's instance, and the http redirect, all read-only, with their answers quoted.
  - The `"3.4.1"` constant found in the login page's JS chunk.
  - The v3.4.1 source files and the docs.umami.is pages (Authentication, Overview, get-website-stats, get-website-metrics, get-website-pageviews, list-websites, get-my-teams, get-team-websites, get-me), each read 2026-12-20.
  - Not run, since no key was available: any authenticated call, the menu names in Option 1, and empty-bucket behaviour, each marked `[INFERENCE]`.
- **The styleguide holds:**
  - `packages/umami/` is made by `arthur plugin new`, with empty `dependencies`, imports only of `@arthur/core` and `@arthur/core/testing`, English only, and the key only in `tokenEnv`.
  - First budget 650 (Open questions). `test/structure.test.ts` enforces this in every ticket.
- **Tickets, in order.** Each is tested against `fakeHost` from `@arthur/core/testing` and a fake Umami: a `node:http` server on a port the OS picks, answering every field of the documented examples, held by a drift test like `packages/dokploy/test/fake-shapes.test.ts`, and answering 401 with the measured body to a wrong key. Each ticket also runs `npm run check` and `npm test` (timeout 1800).
  - **T1. Package, options, client, doctor, `sites`.**
    - The worker runs on the local machine (`"machine": "local"` in the ticket's JSON block, spawned with `--machine local`). Its first step is: `cd <checkout> && node_modules/.bin/arthur plugin new umami --budget 650 --root <worktree>`.
    - Doctor, none critical:
      - `umami (<label>)`: heartbeat, then `GET /api/me`, shown as `ok (user arthur, view-only)` or `ok (user kacper, admin: this key may also change Umami; a view-only user is recommended)`.
      - `umami site (<project>)`: `GET /api/websites/{id}`.
    - Tests:
      - Refusals: url (http public, user, query, fragment), the key (empty, no `umami_` prefix, a space, a non-ASCII character), a duplicate or second unnamed instance, and the piece (not a UUID, an unknown instance, an extra key); none of them prints a value.
      - The client: only GET; a 401, 403, 404 or 500 gives one line naming the instance; a redirect is refused; a timeout; an answer that is not JSON; the key never in output.
      - `sites`: own and team websites without duplicates, `count` over 100, no websites, a refusal for an agent.
  - **T2. `stats`, ranges, who may.**
    - Tests:
      - Each range rule: default 7 days, `--from` after `--to`, a future date, 367 days, a malformed date, the DST days.
      - `--compare yoy`; zero visits (no division by zero).
      - Each actor: owner, coordinator on any project, an agent on its own and on another project, a role agent.
      - A project without a piece; inside a job (the CLI's refusal); the `coordinator.context` line.
  - **T3. `metrics` and `pageviews`.**
    - Tests:
      - Every type accepted; `distinctId`, `query` and an unknown type refused before any request.
      - `--limit` 0, 1, 50 and 51; a value with control characters and one over 120 characters.
      - Missing buckets filled with 0; the 62-line cap; `--unit month`.
  - **T4. `report` and the morning report.**
    - Tests:
      - Changes of exactly -30% and -29%; 49 and 50 visitors the week before; `NO DATA`; a project whose calls fail (its own line, the rest printed).
      - An agent sees only its own line; the week boundary on a Monday in `core.timeZone`.
    - Docs: the vision row, README, config example, and the coordinator doc's section count.
- **Open questions with options and a recommendation:** below.

## Open questions

- **Read-only access:**
  - Options: a view-only user in a team (Option 1 above) / your admin key (Option 2) / share tokens (Option 3).
  - Recommendation: Option 1.
- **First line budget:**
  - Options: 650 / 500 (no `report`, the morning report not touched) / another number.
  - Recommendation: 650.
- **Instances:**
  - Options: named instances as dokploy, your server unnamed with `ARTHUR_UMAMI_TOKEN` / one fixed server `{ url, tokenEnv }`, about 25 lines less, but a config change if a client's Umami comes.
  - Recommendation: instances.
- **The morning report:**
  - Options: Monday only, the week against the week before / every day, the last 7 days rolling (a drop repeats for up to a week) / a separate weekly message from umami's own schedule entry.
  - Recommendation: Monday only.
- **Drop thresholds:**
  - Options: -30% with at least 50 visitors the week before / -50% with at least 20 / only `NO DATA`.
  - Recommendation: -30% and 50.
- **Jobs:**
  - Options: never (the coordinator puts the numbers into the task) / a later core change that passes this one key into chosen jobs.
  - Recommendation: never.
- **Left out for now:**
  - Event properties, funnels, journeys and retention, single sessions, replays and heatmaps, password login.
  - Options: leave out / add event properties later, read-only.
  - Recommendation: leave out.
- **Roadmap:**
  - Options: create T1 to T4 as tickets straight from this plan / as roadmap entries first, as AR0791 did.
  - Recommendation: tickets straight from this plan, since this ticket's Scope names only `plan.md`. T4 adds the vision row.