# AR0764 - Findings

What was discovered while doing this ticket but is not part of it: bugs, risks, gaps, and suggested changes. Workers add entries on their branch; the merge adds the passed review's notes of kind security, bug or risk. One entry per finding, numbered, never deleted: only its Status changes.

A finding ends in one of four statuses: `fixed in <commit>` (the branch fixed it), `ticket <id>` (a planning ticket carries it), `deferred (client summary)` (it goes to the client in a summary, not on the board), or `dropped (<reason>)`. `open` lives only until the merge, which settles every `Status: open` entry as the project's findings mode says: a planning ticket each (the default), one planning ticket for all of them, or `deferred (client summary)`.

## F1. A secret typed as the fourth word of a mistyped `arthur dokploy env` call is still logged

- Kind: security
- Found by: 2026-12-11-worker-a46c7330 (worker), 2026-12-11
- Where: `packages/dokploy/src/dokploy.ts:48`
- What: dokploy registers `loggedWords: 4`, as the ticket's Done means asks (the words up to the variable's name), so `command-ran` keeps `args[0..3]`. A value typed in place of the name, or with a word missing before it, is one of those four words and still reaches `events.jsonl`, the activity day file and `/log`: `arthur dokploy env <app> set OTHER=s3cr3t` (refused as not a variable name, logged `["env", "<app>", "set", "OTHER=s3cr3t"]`) and `arthur dokploy env set OTHER s3cr3t` (the app left out: the usage line, logged `["env", "set", "OTHER", "s3cr3t"]`). Seen by running both through the CLI against a throwaway home and reading its `events.jsonl`.
- Suggestion: `loggedWords: 3` keeps `env <app> set` and leaves both shapes out, at the cost of the variable's name in the log (a change of this ticket's Done means, so the owner's call); or a `loggedWords` that is a function of the words, so each verb keeps its own count. Cleaning lines already written stays out.
- Status: deferred (client summary)

## F2. A docker test fails inside a job on a machine labelled tools: docker

- Kind: test
- Found by: 2026-12-11-worker-a46c7330 (worker), 2026-12-11
- Where: `packages/docker/test/labels.test.ts:204`
- What: the test spawns a fake job whose `.agent-env` inherits the test process's environment, then asserts it holds no `COMPOSE_PROJECT_NAME` and no `docker/jobs`. A job that runs `npm test` on a machine labelled `tools: docker` has both (`COMPOSE_PROJECT_NAME=arthur-<id>`, and `<home>/docker/jobs/<id>` first on `PATH`), so the test fails there on any branch: 12 pass, 1 fail when run alone in this job. With the job's docker variable and `PATH` entry left out (`env -u COMPOSE_PROJECT_NAME PATH=<node>:/usr/local/bin:/usr/bin:/bin node --import @arthur/core/testing --test packages/docker/test/labels.test.ts`), 13 pass.
- Suggestion: the test removes `COMPOSE_PROJECT_NAME` and any `docker/jobs/<id>` entry of `PATH` from its own environment before it spawns the fake jobs, so it checks only what the docker plugin adds. The docker plugin itself stays as it is.
- Status: fixed in 68e31056
