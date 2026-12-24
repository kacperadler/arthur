# AR0858 - arthur meta ads stats: sign-ups counted for the wrong ad, and an outcomes error or a visitor text printed as it is

```json
{
  "id": "AR0858",
  "title": "arthur meta ads stats: sign-ups counted for the wrong ad, and an outcomes error or a visitor text printed as it is",
  "date": "2026-12-23"
}
```

## Description

`arthur meta ads stats` (AR0843) can count the same sign-ups for two ads, can print a password that a project's failing sign-ups command wrote in its error, and prints text a visitor put in a link at any length. This closes those before the report of AR0846 judges ads by their sign-ups.

## Goal

The findings F1, F2, F3, F5, F6, F7 and F8 of AR0843 (`spec/features/AR0843-marketing-meta-each-ad-stats-and-the-project-outcome-roadmap-127/findings.md`):

- F1: sign-ups are matched by `utm_content`, the ad's name alone, and two campaigns of a project may each have an ad of that name, so each shows the sign-ups of both (`src/ads-stats.ts`, `counts.get(adName)`).
- F5: `src/ads-outcomes.ts` prints the first line of a failing outcomes command's stderr or stdout; a database URL with its password in that line reaches the terminal or the agent.
- F6: `src/ads-stats.ts` prints a `utm_content` no ad has, which any visitor can write, at any length and unmarked; no test fails when `text()` is taken off it.
- F7: with no campaign named, one campaign Meta refuses hides the lines of every other (`statsOfAds` returns its lines only after the loop).
- F8: at 60 s only the command itself is killed, so what a wrapper such as `npm run signups` started keeps running.
- F2: `create` in `src/ads-campaign.ts` reads `kept.ids.<kind>[name] === undefined`, so an ad or ad set named `constructor` counts as created already and is skipped without a word.
- F3: `spec/vision.md` still says roadmap 127 is to come, and 128, which AR0845 built (its finding F1).

- Kind: fix

## Done means

- `ads create` refuses, before anything is sent to Meta, a brief whose ad has the name of an ad in another campaign Arthur keeps for the project, naming the ad and that campaign; going on with an unfinished `create` of the same campaign is not refused. When two kept campaigns already share an ad name, `ads stats` says on that ad's line that its sign-ups include the other campaign's, naming it.
- A failing outcomes command's own output is never printed: the line says why it failed (the exit code, not found, no answer in 60 s, not one JSON object of whole numbers) and to run the command by hand to see its output. A test prints a made-up database URL with a password on each stream and finds it in no output.
- A `utm_content` no ad has is printed cut at 100 characters, at most 20 of them with the count of the rest, on a line that says visitors wrote them. A test with a control character and a newline fails when the cleaning is removed.
- With no campaign named, a campaign Meta refuses gets one line with the refusal, and the others are printed; with a campaign named, the command still fails with it.
- At 60 s everything the outcomes command started is ended; the test leaves a child behind and finds it gone, without killing it itself.
- An ad and an ad set named `constructor` are created like any other.
- Each behaviour above has a test that fails before the change. `docs/commands/meta.md` says all of it, and `spec/vision.md` says roadmap 127 and 128 are built.
- The worker never calls the real Meta API. `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/`, `packages/marketing-meta/test/`, `packages/marketing-meta/docs/`.
- `spec/vision.md`: only the words that say 127 and 128 are to come.
- The plugin's line budget in `test/structure.test.ts`, if it needs a raise.

Out:
- The outcomes command's contract, `{ "<utm_content>": <n> }` with `--since` and `--until`: unchanged.
- Running that command in a sandbox: AR0859.

## Decisions
- 2026-12-23: Ticket approved by the owner: AR0858, each sign-up counts for one ad only, no output of a failing sign-ups command, visitor text cut, budget $9.87, after AR0846 merges; the owner: "AR-D921 yes, approve it." (AR-D921)
- 2026-12-24: Line budget of `marketing-meta` raised 2970 to 3108 (+138) by the branch (2c7d4bf9), mostly the new file `ads-names.ts` and ending everything a sign-ups command started at 60 s. The branch also makes `ads add` refuse a name another campaign holds, and `ads report` gives no verdict to an ad set whose sign-ups include another ad's; `spec/vision.md` says 122 to 129 are built, 129 too since AR0846 merged. (coordinator, from the worker's report)
