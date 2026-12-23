# AR0855 - Review 1

- Job: 2026-12-23-review-aff14f32
- Branch: arthur/2026-12-23-worker-c888ccbf
- Commit reviewed: aff244c94bcc4c539c76afd66effedbca5c935a1
- Verdict: PASS

## Final message

No finding blocks the merge. The diff does what the ticket asks, and each named key behavior has a test that fails when the behavior is removed.

- **Masking:** `envFileNames` now adds `CLAUDE_CODE_OAUTH_TOKEN` in one place. `host.ts` passes its `shell`, and `wrapper.ts` uses its own environment. An unset or empty value is dropped by the existing 8-character limit, and a test covers it.
- **Files outside the ticket's In list:** `agent-stream.ts` and `job-stop.ts` cut text to 100 characters before masking it, so most of a token would have stayed in the log. The final message gives this reason. Both changes are needed for the first Done means point, and each has a test.
- **Other cuts:** I searched `packages/core/src` for other places that cut text before masking it and found none that touch job output. The loop limit's reason reuses the masked detail.
- **Docs:** `docs/deploy.md` no longer says the token is not masked.

## Notes

- (risk) packages/core/src/wrapper.ts:84: omp's own transcript in the job record is not masked. A job that prints its environment probably leaves the raw token in `<record>/session/` until the record is pruned. `docs/deploy.md:37` and `config.md:26` say "a job's record" without this exception. This is inferred from `--session-dir <record>/session` and not observed with a real omp; the worker's final message says the same, but no finding records it.
- (minor) packages/orchestration/docs/commands/coordinator.md:44: incomplete list of `host.secrets`. This line, `packages/orchestration/docs/commands/decision.md:22` and `packages/session/docs/session.md:104` name only the env file's and the plugins' values. The redaction they describe is still correct, because each also lists variables whose name holds a secret.

## Checks, on `aff244c9`

| Check | Result |
|---|---|
| `npm run check && npm test` | `tsc` without errors; 2276 tests: 2210 pass, 0 fail, 66 skipped (no systemd user manager, or Unix sockets refused here) |
| `npm run mutate`, first call | 22 mutants, 22 caught, 0 survived, 10 not run (time) |
| `npm run mutate`, second call | 32 mutants, 32 caught, 0 survived |

**Mutations by hand**, against the token tests in `host.test.ts`, `wrapper.test.ts` and `job-control.test.ts` (5 pass on the tip):

| Mutation | Result |
|---|---|
| `envFileNames` defaults to `{}` instead of `process.env` | 3 fail |
| `agentStream()` called without `hide` | 1 fails |
| stray process's command line kept unmasked | 1 fails |
| `loadPlugins` no longer passes `shell` | 1 fails |
| `packages/core/src` from the base commit | the 4 new tests fail, the existing one passes |

I restored each one; `git status --short` is empty.

**The Goal, by CLI:** I ran `arthur spawn` and `arthur jobs` in a temporary repository, with a made-up token and a fake agent. The agent printed the token on stdout and stderr, used it in a tool call and quoted it in its final message.
- `task`, `reason`, `result`, `log`, the event log and the `arthur jobs` output all showed the variable's name.
- None of the 43 files under `.arthur/` held the start of the token.
- The temporary folder is removed.

PASS