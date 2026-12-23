# AR0843 - Review 1

- Job: 2026-12-23-review-00faadf3
- Branch: arthur/2026-12-23-worker-ac0403ba
- Commit reviewed: a7a08d2022f726686f371c57488d426ca6c7d5a1
- Verdict: PASS

## Final message

No finding blocks the merge. The branch delivers roadmap 127 as written, and each edge case its Done means names has a test.

**What I compared against the ticket**
- **Numbers:** `ads stats` makes two insights requests, `time_increment=1` for the days and `all_days` since the start, so reach is never summed. An ad or day with no delivery prints zeros. Money spent with no result prints `none`.
- **Days:** they follow the account's `timezone_name`. The tests cover Warsaw, Los Angeles and a campaign that has not started yet.
- **Outcomes command:** it uses `execFile` with no shell, in the checkout, with only `PATH` and `HOME`, and a 60 s limit. Failure, timeout, non-JSON output, negative or fractional counts and a missing program each give `sign-ups unavailable: ...` with no count.
- **Attribution:** Meta's ad account insights page does say to set `use_unified_attribution_setting` to `true` "to get the same behavior as in the Ads Manager".
- **Line budget:** the raise from 2048 to 2228 is already in the ticket's Decisions on main, so nothing is left for the coordinator there. No source file of the package is over 200 lines.
- **Vision:** `spec/vision.md:78` and `:99` still list 127 as to come. The worker role sends stale vision lines to `findings.md`, and F3 records this one.

## Notes

- (security) packages/marketing-meta/src/ads-outcomes.ts:24: a failing outcomes command can print a credential. The first line of its stderr or stdout is shown as the plan asks, but only Meta's tokens are masked. A database URL with a password in an error line would reach the terminal or the agent.
- (risk) packages/marketing-meta/src/ads-stats.ts:85: text from outside reaches the agent uncapped and unmarked. An unmatched `utm_content` can come from any visitor's URL, and it is printed at any length. `text()` does strip control characters and newlines, but no test catches removing it: changing `text(utm)` to `utm` survived.
- (risk) packages/marketing-meta/src/ads-stats.ts:42: without a campaign name, one refusal by Meta hides every campaign. The lines are only printed after the loop, so an error on one campaign drops those already read. Only broken or unfinished records are isolated (from reading the code, not run).
- (risk) packages/marketing-meta/src/ads-outcomes.ts:35: the 60 s limit kills only the command itself. With a wrapper such as `npm run signups`, the script it started can keep running. The test of a left-behind process has to kill that process itself.
- (minor) packages/marketing-meta/src/ads-stats.ts:50: no test has ad sets with different starts. `Math.min` changed to `Math.max` survived, although the doc page says "the day the campaign's first ad set starts". `ads create` gives every ad set the same start, so this only matters after a hand edit on Meta.
- (minor) packages/marketing-meta/src/ads-outcomes.ts:25: the order of stderr before stdout on a timeout, and `SIGKILL` rather than `SIGTERM`, are not held by a test. Both mutations survived.
- (minor) packages/marketing-meta/src/ads-outcomes.ts:26: a missing checkout folder is reported as `<program> not found`. Node gives the same `ENOENT` for a missing `cwd`.
- (minor) packages/marketing-meta/test/meta-command.test.ts:142: the list of usage verbs stops at entry 126. `ads stats` is checked only in the new test file.
- (minor) packages/marketing-meta/src/ads-stats.ts:17: there are two blank lines in a row.

**Checks**, all on `a7a08d20`:
- **`npm run check && npm test`:** `tsc` reported no errors. Of 2284 tests, 2218 passed, 0 failed and 66 were skipped; the skip reasons shown are sandbox limits (no systemd user manager, no Unix sockets).
- **`npm run mutate -- --max 321`, three calls:** 137 mutants ran, 137 were caught and 0 survived. The other 184 did not run for lack of time.
- **24 mutations by hand, against `meta-ads-stats.test.ts`:** 20 were caught and 4 survived, all four named in the notes. Those caught include the environment, the working directory, the shell, the 60 s limit, the negative count, the time zone, the whole-run range and the `--days` limits.
- **Real CLI:** not run. `npx arthur meta --help` answers `unknown command meta` here because this checkout has no `arthur.config.ts`. I made no call to Meta's API.
- **Worktree:** clean after the mutations.

PASS