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

- A job whose `~/.claude/.credentials.json` holds an expired access token runs `claude -p` and gets an answer: its `claude` takes the refresh lock and stores the refreshed token where the host's `claude` reads it, so the host keeps working after a job refreshed (a refresh token used once by a job and kept only in a copy would leave the host's stale).
- A job still cannot write anything else under `~/.claude`: `settings.json`, `skills/`, `plugins/`, `projects/` and every other entry there stay refused, as today.
- `packages/core/test/sandbox.test.ts` gets a test, with a fake home, that fails before the change and passes after: under the sandbox a job makes and removes the lock and replaces the credentials file the way `claude` does, and a write to that home's `.claude/settings.json` is refused.
- The worker says how `claude` writes the credentials file (in place, or a temporary file renamed over it, which needs the folder) and why the grant it chose is the least that works.

## Scope

In:
- `packages/core/src/job-sandbox.ts` (`writable`, or the Landlock rules it feeds if a grant on a file being replaced needs one).
- `packages/core/test/sandbox.test.ts`.
- `docs/` page on the job sandbox, if one lists what a job may write.

Out:
- Exposing the credentials file's content to a job beyond what claude needs.

## Decisions

- 2026-12-19: Source: a project agent's report of 2026-12-19
- 2026-12-20: Ticket approved by the owner: AR0825, a job may write only the Claude Code refresh lock and token file under ~/.claude, budget $10.48, started after the usage window resets ~23.12; the owner: "AR-D887 approve" (AR-D887)
