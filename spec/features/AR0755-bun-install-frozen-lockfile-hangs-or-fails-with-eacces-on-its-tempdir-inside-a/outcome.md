# AR0755 - Outcome

- Merged: 2026-12-06, `fe674472`
- Branch: arthur/2026-12-06-worker-4ea03422
- Reviews: review-1.md PASS
- Cost: worker $6.67, reviews $0.76; review rounds 1

## What went in

- packages/core/src/job-sandbox.ts: `agentCaches(folder)` names npm's and bun's caches (`npm_config_cache`, `BUN_INSTALL_CACHE_DIR`) in a folder; `cached` builds the install's environment from it, with the same variables in the same order as before.
- packages/core/src/wrapper.ts: the agent's environment takes `agentCaches` over the record's `cache`, so its bun's cache is the record's `cache/bun` beside npm's `cache/npm`.
- packages/core/test/sandbox.test.ts: a new test runs a real `bun install --frozen-lockfile` as a job's install and as its agent, to exit 0 within 20 s, skipped where bun is not on the PATH; the `npm ci` test asserts the agent's `BUN_INSTALL_CACHE_DIR`; the `refs/replace` test asserts `GIT_NO_REPLACE_OBJECTS` is `1` for the install and the agent.
- packages/core/docs/commands/spawn.md: "The sandbox" says the agent's npm and bun both use the record's caches, and what bun prints when left with the shared one.
- spec/features/AR0755-bun-install-frozen-lockfile-hangs-or-fails-with-eacces-on-its-tempdir-inside-a/findings.md: F1, the cause of the EACCES with the refused path and the command's output, fixed in ccd20af9; F2, the install step's hang that did not reproduce, open.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 1914/1986 passed.

## Left open

- Deferred (client summary): F2. The install step's 12-minute hang did not reproduce; nothing bun writes there is refused
- Deferred (client summary): F3. the install-step hang is still unexplained
