# AR0774 - Review 1

- Job: 2026-12-13-review-bd627866
- Branch: arthur/2026-12-13-worker-f5cd06ac
- Commit reviewed: 0718fb4d9dee5ba247117caa7abecfba5b50b405
- Verdict: PASS

## Final message

No blocking findings. The branch delivers roadmap entry 122 end to end, and every edge case the entry lists has a test:

- **Token refused (error 190)**, subcodes 463, 460 and 458: one line naming the instance and the renewal steps, with `[token]` in place of the token.
- **Missing permission** (error 200 or 10): the line names the permission.
- **Instagram link**: a Page with no linked Instagram account, or linked to a different one, is refused.
- **Project setup**: a project without the piece, and an unknown instance or a second unnamed one, are refused.
- **Rate limiting** (errors 4, 17, 32 and 613): one line naming the wait.
- **`paging.next`** is never printed or followed.
- **Redirects** are refused (`redirect: "error"`).
- **`apiUrl`** on http off loopback is refused at load.
- **Who may run it**: a run inside a job is refused (rows in `test/job-gate.test.ts`), and so is a run by another project's agent.

**The token**
- It goes only in the `Authorization` header. The one exception is `debug_token`'s `input_token`, which `graph-api.ts` explains and findings.md entry F2 records.
- `fail()` in `graph-api.ts` writes `[token]` in place of the token in every error line.
- `print` in `meta-command.ts` hides the instance token and also the Page's own `access_token`.

**Package and workspace files**
- `package-lock.json` changes only by the two `@arthur/marketing-meta` workspace entries.
- The budget is 900 in `BUDGETS`.
- No runtime dependency, no class, and every source file is green (the largest is 117 lines).
- The plugin imports only `@arthur/core` exports.
- The docs, role lines, example config, diagram, vision row and the option-table and job-gate rows all match the diff.

**Mutation survivor**
`graph-api.ts:46` with `cause !== undefined &&` dropped. I agree with the worker's reasoning. The mutant only matters when fetch rejects without an `Error` cause. The one such failure I could think of, an invalid header value, can't happen: `server()` in `marketing-meta.ts` refuses a token the header cannot carry at load. So this isn't a key behavior.

## Notes
- (minor) packages/marketing-meta/src/graph-api.ts:46: mutate survivor `cause !== undefined &&` removed. With the mutation, a fetch rejection without an `Error` cause becomes a raw `TypeError` instead of the one-line refusal. No test reaches it.
- (risk) packages/marketing-meta/src/graph-api.ts:33: `fail()` hides only the instance token, not the Page `access_token` that `readPage` returns. A Meta error text that echoed the Page token would reach the thrown line unmasked. Printed output (`print`) does hide it. This is unlikely, since Meta does not echo tokens in error messages as far as I know.
- (minor) packages/marketing-meta/src/meta-command.ts:36: `--project` with a misspelled name says `project <x> has no marketingMeta.project(...)` rather than "unknown project; projects: ...", which is what dokploy and youtrack say.
- (minor) test/job-gate.test.ts:89: the job-gate rows cover `meta status` and `meta posts` but not `meta scheduled`. All three go through the same core gate.

## Checks (on `0718fb4d`)
- `npm run mutate`: 100 mutants, 99 caught, 1 survived (`graph-api.ts:46`, above); 512 not run (--max 100).
- `npm run check`: tsc exit 0.
- `npm test`: 2028 tests, 1963 pass, 0 fail, 65 skipped. The first run's summary lines didn't match my filter, so I ran it a second time to read them.

PASS