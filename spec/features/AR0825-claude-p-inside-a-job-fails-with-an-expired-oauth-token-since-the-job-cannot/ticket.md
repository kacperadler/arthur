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
- [INFERENCE] The worktree guard refuses a job's writes into the home folder, so a job's `claude` cannot store the refreshed token and fails; not yet reproduced inside a job.

- Kind: fix

## Done means

<!-- Set after the cause is confirmed inside a job: how a job's claude gets a valid token without the job writing the owner's home folder, and the test that proves it. -->

## Scope

In:
<!-- After the cause is confirmed. -->

Out:
- Exposing the credentials file's content to a job beyond what claude needs.

## Decisions

- 2026-12-19: Source: a project agent's report of 2026-12-19
