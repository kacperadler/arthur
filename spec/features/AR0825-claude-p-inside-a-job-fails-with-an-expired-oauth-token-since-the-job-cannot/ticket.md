# AR0825 - claude -p inside a job fails with an expired OAuth token, since the job cannot write the refreshed token into the home folder

```json
{
  "id": "AR0825",
  "title": "claude -p inside a job fails with an expired OAuth token, since the job cannot write the refreshed token into the home folder",
  "date": "2026-12-19"
}
```

## Description

A job that runs `claude -p` (a skill's review loop, for example) gets `401 OAuth access token has expired` once the token in `~/.claude/.credentials.json` has expired, while the same command on the host works and refreshes it. Jobs then lose every step that calls Claude Code until someone runs it on the host.

## Goal

Evidence (2026-12-19, ~10:00 Warsaw):
- A project agent reports `claude -p` inside two jobs (2026-12-18 and 2026-12-19) answering `401 OAuth access token has expired`.
- On the host: `~/.claude/.credentials.json` last written 2026-12-18 14:01 UTC; `claude -p 'Answer with the one word ok'` answered `ok`, and the file was then written at 2026-12-19 08:59 UTC: the host refreshed the token.
- Confirmed inside a job on 2026-12-20 (a project agent's report, from a worker's run): every `claude -p` answered 401 `OAuth access token has expired`, and `claude --debug-to-stderr` showed `EACCES` on `mkdir /home/kacper/.claude/.oauth_refresh.lock`. The cause: the job sandbox's write list, `writable` in `packages/core/src/job-sandbox.ts:72-78`, grants `~/.omp` but nothing under `~/.claude`, so a job's `claude` can neither take the refresh lock nor store the refreshed token.
- The worker fell back to `omp -p --model opus --tools read,glob`, which worked: jobs lose `claude -p`, not Claude.

- Kind: fix

## Done means

Changed on 2026-12-23 after AR-D915: no grant under `~/.claude` lets a job store a refreshed token without opening `settings.json` too, so jobs get a long-lived token and the sandbox stays as it is.

- `docs/setup.md` says how to give jobs' `claude -p` a login that does not expire within hours: run `claude setup-token` once, put `CLAUDE_CODE_OAUTH_TOKEN=<token>` in the env file the service reads (`~/.config/arthur.env`), make that file readable by its owner alone (`chmod 600`), restart `arthur run`; the token lasts a year, and how to renew it. It is optional: only jobs that run `claude -p` need it.
- `docs/deploy.md` says that this token reaches every job and each of its tool calls, and why a job is given no write under `~/.claude` instead: `claude` replaces its credentials file by a rename, which needs the whole folder, `settings.json` and its hooks included.
- No page says or implies that a job can refresh the login in `~/.claude`.
- No sandbox code changes, and no real token, login or credentials file is read, printed or used.

## Scope

In:
- `docs/setup.md`, `docs/deploy.md`.
- The docs page on the job sandbox, if one lists what a job may write.

Out:
- `packages/core/src/job-sandbox.ts`, any grant under `~/.claude`, and a separate login folder for jobs (options B, C and D of AR-D915).

## Decisions

- 2026-12-19: Source: a project agent's report of 2026-12-19
- 2026-12-20: Ticket approved by the owner: AR0825, a job may write only the Claude Code refresh lock and token file under ~/.claude, budget $10.48, started after the usage window resets ~23.12; the owner: "AR-D887 approve" (AR-D887)
- 2026-12-23: Option A: jobs' claude uses a long-lived token the owner makes once with claude setup-token, in CLAUDE_CODE_OAUTH_TOKEN of the environment arthur run starts in; the sandbox stays as it is and nothing under ~/.claude becomes writable; AR0825 becomes a docs change; the owner: "g with recommendation" (AR-D915)
