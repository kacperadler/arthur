# AR0859 - The ads outcomes command runs a script of the repository outside the job sandbox

```json
{
  "id": "AR0859",
  "title": "The ads outcomes command runs a script of the repository outside the job sandbox",
  "date": "2026-12-23"
}
```

## Description

A project's sign-ups command (`ads.outcomes`) is a script of the project's repository, and `arthur meta ads stats` runs it as the user Arthur runs as, with no sandbox. A script a job changed and a merge let in could then read that user's files.

## Goal

Finding F4 of AR0843: `signups` in `packages/marketing-meta/src/ads-outcomes.ts` runs the command with `execFile`, in the checkout, with `PATH` and `HOME` alone, as the AR0773 plan says. That it can read Arthur's own env file follows from Unix file permissions and was not tried. Roadmap 129 (AR0846) will run it once a day from `arthur run`, with nobody watching.

The choice is open: run it in the job sandbox, which must still let it reach the project's database and the file its address is in, or require a command outside the repositories jobs write to. No project names `ads.outcomes` as part of this ticket.

- Kind: security

## Done means

- The owner has chosen between the two, and the chosen one is built.
- A test's outcomes script that tries to read a made-up env file of Arthur's gets nothing, and one that only counts still answers.
- `packages/marketing-meta/docs/` says what the command may read and reach.
- `npm run check`, `npm test` and `npm run mutate` pass on the clean tip.

## Scope

In:
- `packages/marketing-meta/src/ads-outcomes.ts`, its test and docs; what the core must publish for it, once the choice is made.

Out:
- The other findings of AR0843: AR0858.

## Decisions
