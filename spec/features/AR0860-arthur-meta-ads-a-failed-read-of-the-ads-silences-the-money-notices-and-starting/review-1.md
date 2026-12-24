# AR0860 - Review 1

- Job: 2026-12-24-review-1f86b508
- Branch: arthur/2026-12-24-worker-7e4bdf1b
- Commit reviewed: bb97e8813a7ffe749b744604e948af6c04c945c0
- Verdict: PASS

## Final message

No finding blocks the merge. The diff meets every Done means point, and each new behavior has a test that fails on the base source. `ads add` name refusal is the exception: AR0858 already built it, and its test fails when I remove the check.

## Notes

- (risk) packages/marketing-meta/src/ads-watch.ts:86: a restart between the two reads repeats a money notice. `watch.json` is written only after the ads read ends, which can take up to 30 s a page. My probe stopped there: the 80% notice had gone out, the file was absent, and the next watch sent it again. Nothing is lost; writing the file after each read would close it.
- (risk) packages/marketing-meta/src/ads-add.ts:67: the take-up depends on Meta returning the creative exactly as sent. The worker's message says this is unverified, but `findings.md` does not. If Meta adds a button, rewrites the link or changes the image hash, `ads add` refuses the paused ad. The owner must then delete it by hand; no second ad is made.
- (minor) packages/marketing-meta/src/ads-report.ts:95: the report's budget move now also obeys `spend_cap`, though the ticket's Out leaves proposals to AR0846. It keeps the doc's promise that nothing is proposed that `ads budget` would refuse. It costs one more Meta read per started campaign.
- (minor) packages/marketing-meta/src/ads-commands.ts:53: the comment says `start` turns on the record's ad sets and ads. That now holds only for a first start, as the comment at line 146 says.
- (minor) packages/marketing-meta/src/ads-add.ts:61: the refusal says "delete in Ads Manager" without saying what to delete.

## Checks on `bb97e881`

- **`npm run check && npm test`:** `tsc` had no errors. Of 2439 tests, 2373 passed, 0 failed and 66 were skipped (no systemd user manager or Unix sockets in this sandbox). This matches the worker's counts.
- **`npm run mutate`:** took three calls to finish. 100 mutants, 100 caught, 0 survived, 155 not run because of `--max 100`.
- **New tests on the base source:** 14 of 91 failed across the changes, report, watch and campaign test files. All 91 pass on the tip.
- **Hand mutants:** all 13 were caught.
  - **Start:** a restart writing every ad, the paused filter inverted, the ask-line note dropped.
  - **Watch:** a cap change ignored, the cap not recorded, the two reads chained in either order.
  - **Budget:** the `spend_cap` check off, its limit moved by one.
  - **Add:** a non-paused, differing or recorded ad taken up, the name claim removed. The last is caught by `meta-ads-names.test.ts`.
- **Discarded run:** my first pass of the base-source run and the hand mutants overlapped in one checkout, so I threw both out. The results above are from the sequential rerun.
- **Take-up before a first start (probe):** `ads start` refuses while the unrecorded ad exists. Running `ads add` again takes it up, and the first start then sets all three ads `ACTIVE`.
- **Merge with main at `d09b3de3`:** `git merge-tree` reports no conflict.
- **Not checked:** `npx arthur meta --help` does not run here because the checkout has no `arthur.config.ts`. I read the doc page directly and ran the commands only through the fake host.

All mutations and probes are restored, and the checkout is clean.

PASS