# AR0833 - Review 2

- Job: 2026-12-20-review-7807628d
- Branch: arthur/2026-12-20-worker-f578bbcf
- Commit reviewed: 26707e87374ad11195609925cfbd26e2931fb59e
- Verdict: PASS

## Final message

I found no blocking findings. Both findings from review 1 are fixed, and the tests catch the old order wherever it is put back.

- **Order in `fail`** (`packages/umami/src/umami-api.ts:37`): whitespace is collapsed, then `CONTROL` is removed, then the key becomes `[token]`, then the line is cut at 300. I put the old order back two ways: the key hidden before cleaning, and the cut before the key is hidden. Each made `umami.test.ts` fail, in the client test (rows `\u0001`, `\u007f`, `\u009b`, `\u202e`, `\u2066` and the key across the 300 cut).
- **Order in `text`** (`umami-api.ts:79`): clean, then hide the key, then cut at 120. Hiding the key before cleaning failed both the doctor test and the `sites` key test. Cutting before hiding failed the `sites` key test. Taking out the hiding entirely failed both.
- **No Umami value printed outside `text()`** after the line-level replace was removed:
  - In `umami-command.ts`, the only values from Umami that are printed are the website id, name and domain, and each goes through `text(…, instance.token)`. Everything else printed comes from config: the instance label, the project names and the usage line. The `and N more` count is a number the code works out.
  - In `umami-doctor.ts`, the username, role and the site's name and domain all go through `text`. The website id comes from the project's piece, which must be a UUID.
  - Every error line goes through `fail`.
- **Key never in output or in the URL:** the key goes only in the `Authorization: Bearer` header. The query holds only `pageSize` and `includeTeams`. Path ids are team ids that pass `UUID` (taking that check out failed the "team id that is no UUID" test) or the piece's website, which must be a UUID.
- **GET only, no redirect:** `method: "GET"` and `redirect: "error"`. Changing it to `POST` failed 8 tests; changing it to `redirect: "follow"` failed the client test, which also checks that the other server received nothing.
- **Agents refused:** the check is the same rule `arthur meta` uses (`/^agent:([^/]+)/`). Disabling it failed the agent-refusal test.
- **Refused inside a job:** `arthur umami` is registered without `inJob`, so the core's generic check in `packages/core/src/cli.ts:34` refuses it before it runs, and the test pins that.
- **Rest of the diff:**
  - The fake Umami listens on `127.0.0.1:0`.
  - There are no dependencies and no class, enum, `index.ts`, `types.ts` or `utils.ts`.
  - Every source file is green, the largest at 81 lines, 325 lines in total against the 650 budget.
  - The `docs/plugin-api.md` rows and the command doc match the code.

## Notes
- (minor) packages/umami/src/umami-api.ts:73: `CONTROL` keeps some invisible characters. These are U+200B to U+200F (zero-width characters and LRM/RLM), U+061C and U+FEFF. A key that Umami echoes split by one of them is printed as two visible halves and not as `[token]`. The printed bytes are still not the key, and only the configured server can send such text. The doc page lists exactly the ranges the code removes, so it does not mislead.
- (minor) packages/umami/src/umami-command.ts:48: removing the `found.has` check changes nothing a test can see. `Map.set` with the same key never makes a duplicate; only which record is kept changes.

## Checks
All on 26707e87. Following your instruction, I ran single test files only: no `npm test` and no `npm run mutate`.
- `node --import @arthur/core/testing --test` on each file:
  - `packages/umami/test/fake-shapes.test.ts`: 2 pass, 0 fail
  - `packages/umami/test/umami-command.test.ts`: 6 pass, 0 fail
  - `packages/umami/test/umami.test.ts`: 6 pass, 0 fail
  - `test/structure.test.ts`: 20 pass, 0 fail
  - `test/option-tables.test.ts`: 5 pass, 0 fail
- `npm run check`: tsc exited 0 with no output.
- Hand mutations, each run against `umami.test.ts` and/or `umami-command.test.ts`:
  - All 10 that change behaviour were caught: the old order in `fail` (2), the old order in `text` (2), the key not hidden in `text`, direction marks taken out of `CONTROL`, `redirect: "follow"`, `POST`, agents not refused, and the team-id UUID filter removed.
  - The `found.has` removal changed nothing (see Notes).
  - Each file was restored with `git checkout -- <file>`, and `git status --short` was empty at the end.

PASS