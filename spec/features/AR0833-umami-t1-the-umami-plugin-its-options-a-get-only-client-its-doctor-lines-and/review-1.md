# AR0833 - Review 1

- Job: 2026-12-20-review-e6ff33ca
- Branch: arthur/2026-12-20-worker-f578bbcf
- Commit reviewed: ccb66726bb9f65b627a1bea7340356f69128918c
- Verdict: FAIL

## Final message

The branch fails on the first risk you named: the key can end up in printed output, and one of the lines that hides it has no test. Options, piece checks, GET-only with no redirect, the actor rule and the doctor lines all hold, but these two gaps break the Done-means line "the key never appears in output, only `[token]`".

## Findings

1. **`packages/umami/src/umami-api.ts:36`: the key is hidden before control characters are removed, so a server can bring it back.** `fail` first replaces the key with `[token]`, then removes control characters. If an error message holds the key with a control character inside it, the replace finds nothing, and removing the character rebuilds the key in the printed line. A throwaway script showed it: a 500 answer with `{"error":{"message":"echo umami_k7Q2mX9p\u0001L4vR..."}}` printed `instance (unnamed): 500 for x: echo umami_k7Q2mX9pL4vR8sT1wY6zA3bC5dE0fG2h`, and the check for the full key in the line was `true`. Only the configured server or its proxy can do this, and either already holds the key. But the line goes into the coordinator's transcript and logs. The fix is to clean the whitespace and control characters first and hide the key last. The test at `umami.test.ts:110` should get a row with a control character inside the key.

2. **`packages/umami/src/umami-command.ts:26`: no test covers the `[token]` hiding in `arthur umami sites`.** I changed `console.log(line.replaceAll(instance.token, "[token]"))` to `console.log(line)` and all 13 umami tests still passed. The code comment and the command's doc page both say every printed line shows the key as `[token]`. Either a test needs a website whose name or domain holds `TOKEN` (a scripted `websites` answer, expecting `[token]`), or the line should go as a guard against a case that cannot happen. As it stands it is a claimed key-safety behaviour that no test holds.

## Notes
- (minor) `packages/umami/src/umami-api.ts:71`: Unicode direction and isolate characters (U+202A-202E, U+2066-2069) and U+2028 are not removed from Umami text. `CONTROL` only covers C0 and C1, so a website name can still reorder what a terminal shows. This is the same pattern as dokploy's `text()`.
- (minor) `packages/umami/src/umami-doctor.ts:23,38`: the doctor `ok` lines use Umami's username, role, website name and domain without hiding the key, unlike `sites`. Nothing reads the `token` field of `/api/me`, so this is safe today; the test at `umami.test.ts:154` holds it.
- (minor) `packages/umami/src/umami-command.ts:50`: `and N more` adds each list's `count` past its first 100, so a website in two long lists counts twice. `docs/commands/umami.md:18` says so.
- (risk) `packages/umami/src/umami-command.ts:20`: the agent refusal depends on the `actor` that orchestration provides. A process that does not provide one counts as the owner's shell. This is the same as `arthur meta`, so the rule itself is not new here.

## Checks
All run on `ccb66726`. Per your instruction I did not run `npm run mutate` or the full `npm test`, so neither result is claimed here.
- `npm run check`: tsc finished with no errors.
- Each test file on its own, `node --import @arthur/core/testing --test <file>`:
  - `packages/umami/test/fake-shapes.test.ts`: 2 pass, 0 fail.
  - `packages/umami/test/umami.test.ts`: 6 pass, 0 fail.
  - `packages/umami/test/umami-command.test.ts`: 5 pass, 0 fail.
  - `test/structure.test.ts`: 20 pass, 0 fail.
  - `test/option-tables.test.ts`: 5 pass, 0 fail.
- Hand mutations, each run against the umami test files and then restored with `git checkout -- packages/umami/src`. The checkout was clean afterwards.

| Mutation | Result |
|---|---|
| `redirect: "error"` removed | caught, 1 fail |
| `[token]` hiding removed from `fail` | caught, 1 fail |
| `method: "POST"` | caught, 7 fail |
| control-character removal dropped from `text()` | caught, 2 fail |
| 120-character cut removed | caught, 1 fail |
| actor rule made to match only `agent:<p>`, not `agent:<p>/<x>` | caught, 1 fail |
| UUID check on team ids removed | caught, 1 fail |
| `[token]` hiding removed from `sites` | **survived**, 13 pass (finding 2) |
| timeout signal removed (`umami.test.ts` only) | 5 pass, 0 fail of 6 tests; the sixth, which waits on a server that never answers, did not finish |

- Throwaway script for finding 1: printed the full key, `leaks: true`; the script was deleted.
- Read for the job rules: `cli.ts:34` refuses inside a job any command without `inJob`, and `env.ts` `findEnv` finds the nested `instances[].tokenEnv`. So inside a job the plugin is not loaded and its command is refused.

FAIL