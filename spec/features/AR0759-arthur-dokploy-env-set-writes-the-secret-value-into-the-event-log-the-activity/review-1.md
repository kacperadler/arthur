# AR0759 - Review 1

- Job: 2026-12-05-review-53b45d95
- Branch: arthur/2026-12-05-worker-1762c024
- Commit reviewed: ca6da2dc2aec33d241893d0bb8b127adfa0db4d2
- Verdict: FAIL

## Final message

FAIL

## Findings

1. **`spec/roadmap.md:755` still describes the old command.** The dokploy roadmap entry says ``env <app> names|set <NAME> <value>` prints names only and sets one variable``. The branch removed that form, and a word given as a value is now refused. The review criteria fail a branch when a roadmap line still says what the branch changed, unless the file is in the Scope's Out, and the Out names only "redacting `command-ran` in general" and "cleaning old log lines". Worker branches here do edit the roadmap (`d046d371 docs(AR0739)`, `f6afac44 docs(AR0717)`). Fix: change the roadmap's `set <NAME> <value>` to `set <NAME>` with the value on stdin. I found no other stale `set <NAME> <value>` in the docs, roles or code. The copies in the AR0654 ticket and findings are history.

Everything else you asked about holds:
- **Nothing logs the piped value.** I ran the real CLI against the fake Dokploy (throwaway test, now removed) with four values: `s3cr3tA\ns3cr3tB`, `-s3cr3tDash`, `--version` and a lone `\n`. All four exited 0. The app's env became `MULTI='s3cr3tA\ns3cr3tB'\nDASH=-s3cr3tDash\nVER=--version\nEMPTY=`. Each `command-ran` `args` was only `["env","kXx3fresh03","set","<NAME>"]`, and no secret appeared in `events.jsonl`. The activity lines and `/log` replies are built from those `args` (`activity-line.ts:44`, per the ticket). I did not run the activity plugin, so for those two this is `[INFERENCE]`. The dokploy plugin emits no events of its own (grep for `emit|append` in `packages/dokploy/src` found nothing).
- **Every refusal comes before any request.** `dokploy-env.ts:15` runs `piped()` before `application.one`, and `target()` in `dokploy-command.ts` is synchronous with no request. Swapping those two lines makes 2 tests fail.
- **The empty-stdin refusal is justified.** Without it, stdin `/dev/null` would set the variable to empty without anyone asking. A lone newline still sets it empty on purpose: the `EMPTY "\n"` test row covers that, the doc says so, and the refusal message says so.
- **The budget raise 887 → 899 is named for the outcome** in the worker's final message. The structure test passes, and no dokploy file is yellow.

## Hand mutations (dokploy tests, each restored with `git checkout`)

| Mutation | Result | Failing tests |
|---|---|---|
| Drop the trailing-newline strip (`return input`) | fail 2, pass 52 | "env set adds or replaces one variable…" and "env set run by arthur takes the value on stdin…" |
| Accept the extra word as the value (`if (word !== undefined) return word`) | fail 2, pass 52 | "env set refuses before any request…" and "env set run by arthur…" |
| Remove the terminal check | fail 1, pass 53 | "env set refuses before any request…" |
| Remove the empty-input refusal | fail 1, pass 53 | "env set refuses before any request…" |
| Read stdin after `application.one` | fail 2, pass 52 | "env set refuses before any request…" and "env set run by arthur…" |

## Notes
- (risk) packages/dokploy/src/dokploy-env.ts:30: stdin that stays open blocks forever. If the caller forgets the pipe and stdin is an open pipe that never reaches EOF (a tool runner's stdin, for example), `Array.fromAsync(process.stdin)` waits with no timeout and no message, where the user would expect the refusal.
- (minor) packages/dokploy/src/dokploy-env.ts:32: a CRLF-terminated value keeps its `\r`. Only `\n` is dropped, so piped `value\r\n` sets `value\r`.
- (minor) packages/orchestration/roles/coordinator.md:49: the hint `printf '%s' '<value>'` breaks on a value that contains `'`. The doc's `"$VALUE"` form does not have this problem.
- (minor) packages/dokploy/docs/commands/dokploy.md:33: the documented `printf '%s' "$VALUE"` form cannot set an empty value, because an empty `$VALUE` is refused. The refusal message points to the lone-newline form.

## Checks (on ca6da2dc)
- `npm run mutate`: 45 mutants, 45 caught, 0 survived.
- `npm run check`: tsc clean.
- `npm test`: tests 1984, pass 1919, fail 0, cancelled 0, skipped 65.
- Real-CLI probe with the four values above, plus empty stdin: values set as listed, no secret in `events.jsonl`, empty stdin exit 1 with "got nothing on standard input".
- Hand mutations: see the table; each one was caught.
- `git status --short` after restoring: clean.

FAIL