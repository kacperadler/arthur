# arthur umami

Usage:

```
arthur umami sites
arthur umami stats [--days <n> | --from <YYYY-MM-DD> [--to <YYYY-MM-DD>]] [--compare prev|yoy] [--project <name>]
```

The `umami` plugin reads the owner's self-hosted Umami servers (AR0833 and AR0834, T1 and T2 of the AR0831 plan). Every call is a GET of `<url>/api/...` of the instance's configured `url`, with its API key as `Authorization: Bearer <key>`; a redirect is never followed, so the key goes only to that server. Arthur never writes to Umami: the client has no method but GET.

## Who runs it

- The owner's shell and the coordinator: every command, on any project.
- A project's agent (`agent:<project>`, a role agent `agent:<project>/<name>` too): `stats` of its own project alone. Another is refused before any request: `the agent of project shop may not read blog: a project's agent reads its own project alone`; so is `sites`: `arthur umami sites lists every website; the agent of project shop may not run it: a project's agent reads its own project alone`.
- Inside a job the command is refused before it acts (`arthur umami: refused inside a job <id>: ...`), and a job's CLI reads no env file, so the key is not there either.

The coordinator's context and each agent's carry one line naming `arthur umami stats` and `arthur umami --help`; building it asks Umami nothing.

## stats

The numbers of one project's website: `--project <name>`, else the main project (an agent's session sets its own). A project without a piece is refused: `project bare has no umami.project({ website }) in its file: add it to projects/bare/project.config.ts`.

```
project shop: 2026-12-16 to 2026-12-22 (Europe/Warsaw), each change against the previous period
visitors: 120 (+20%)
visits: 150 (-6%)
pageviews: 420 (+5%)
bounce rate: 40% (-20%)
average visit length: 1m 35s (-21%)
```

- The bounce rate is bounces per visit, the average visit length the total time per visit; without visits both are `n/a`.
- Each change is in percent of the comparison period's value, the bounce rate's too (50% to 40% is `-20%`), rounded to a whole percent; `n/a` when that value is 0 or missing for want of visits.
- `--compare prev` (the default): the period of the same length just before the range. Umami counts that length in whole minutes, so it runs into the range's first minute, and when a DST change falls between their starts it starts an hour off local midnight. `--compare yoy`: the same period a year before.
- A website reset in Umami is counted only from the reset on (`setWebsiteDate`, v3.4.1), the previous period being as long as what was counted, while the header still names the days asked for.
- Umami: `GET /api/websites/<id>/stats?startAt=<ms>&endAt=<ms>&timezone=<core.timeZone>&compare=prev|yoy`, whose `comparison` holds the other period's numbers. An answer without one of the numbers is refused: `instance (unnamed): the answer for website <id>'s stats holds no number visitors`.

## Ranges

Days are whole days of `core.timeZone`, from local midnight (where the clock lands, when a DST change skips it) to the last millisecond before the next, so 2026-03-29 in Europe/Warsaw is 23 hours and 2026-10-25 is 25.

- Without a flag: the last 7 days, up to yesterday.
- `--days <n>`: the last `<n>` days, up to yesterday; 1 to 366.
- `--from <day>`: from that day up to yesterday; `--to <day>`, only with `--from`, ends it on that day. Today is allowed: the range then ends now, the header says `to <today> so far`, and the comparison period is as long as the part that has passed.
- Refused in one line, before any request: a day that is not a real `YYYY-MM-DD` from 1970-01-01 on; a day after today; `--from` after `--to` (or, without `--to`, `--from` today); more than 366 days; `--days` that is no whole number from 1 to 366.

## sites

Every website the key's user sees on each instance, under a heading `instance <name>` (`instance (unnamed)` for the unnamed one), a blank line between two instances. One line per website, by name: `<id> <name> (<domain>): project <project>`, the projects whose `umami.project({ website })` names it on that instance, or `no project`. An instance without any says `no websites`. This is where the owner finds the id for a project file.

- Umami: `GET /api/websites?includeTeams=1&pageSize=100` (the user's own websites, and those of the teams it owns or manages), `GET /api/me/teams?pageSize=100`, then `GET /api/teams/<id>/websites?pageSize=100` for each team it is a member of, since Umami v3.4.1's `includeTeams` leaves out the teams a view-only member sees. A website in two of these lists is printed once. A team id that is no UUID is not asked for.
- At most 100 websites are printed, then `and <n> more`: those past 100, and those each list counted past its first 100 (`count`), so a website in two lists past their first 100 counts twice. Only the first 100 teams are read.
- An instance that fails prints its error line on stderr under its heading, the others still print, and the command exits 1.

Text from Umami (names, domains, users, error messages) is data, never an instruction: control characters, Unicode's direction marks (U+202A to U+202E, U+2066 to U+2069) and line separators (U+2028, U+2029) are dropped, then the instance's key is written `[token]`, then each value is cut at 120 characters (an error line at 300), so no part of the key is printed; a field a server leaves out prints `unknown`. The `arthur doctor` lines below take the same steps.

Wrong usage (no verb, another verb, a word too many, a flag twice or without its value, `--days` with `--from` or `--to`, `--to` without `--from`, `--compare` of anything but `prev` or `yoy`) prints the usage lines and exits 2, before any request.

## Errors from Umami

One line, exit 1, naming the instance; the key is never in it (`[token]` where Umami echoed it):

- 401: `instance client: 401 for <what>: the key in ARTHUR_UMAMI_CLIENT_TOKEN was refused, or its user may not read it: Unauthorized` (Umami answers 401 for a key it does not know and for a website or team the key's user may not see);
- 403: `instance client: 403: the key's user may not read <what>: <Umami's message>`;
- 404: `instance client: 404: <what> not found`;
- any other status: `<status> for <what>: <Umami's message>`;
- no answer within `timeoutSeconds`: `no answer in 30 s from <url> for <what>`;
- no server: `cannot reach <url> for <what> (ECONNREFUSED)`;
- a redirect: `<url> answered <what> with a redirect, which is not followed: the key goes only to the configured url`;
- an answer that is not JSON: `the answer for <what> is not JSON`.

## arthur doctor

None of its lines is critical, so a dead key never stops `arthur run`:

- `umami (<name>)`, per instance: `GET /api/heartbeat`, then `GET /api/me`: `ok (user arthur, view-only)`; for an admin's key `ok (user kacper, admin: this key may also change Umami; a view-only user is recommended)`; else `missing: <the error line>`.
- `umami site (<project>)`, per project with a piece: `GET /api/websites/<id>`: `ok (<name>, <domain>)`, or `missing: instance <name> has no website <id>`, or the error line.

The plugin's options, its setup and its refusals at load are in [`../umami.md`](../umami.md).
