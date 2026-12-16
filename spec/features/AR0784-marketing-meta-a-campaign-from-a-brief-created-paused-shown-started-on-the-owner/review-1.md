# AR0784 - Review 1

- Job: 2026-12-16-review-a9761d02
- Branch: arthur/2026-12-15-worker-9a77ea2e
- Commit reviewed: 2e4c9c6d95b24e4d80d0fdda51175125a2a243cc
- Verdict: PASS

## Final message

Nothing blocks the merge. The money paths hold for campaigns of up to 25 ads and 25 ad sets. One thing needs your decision first: the ticket's Decisions do not record the line budget raise from 1190 to 1630.

**Money checks**
- **Created paused:** every create sends `status: "PAUSED"`: the campaign, each ad set and each ad (`ads-campaign.ts:96,103,118`). Creatives have no status field. The tests check the exact fields sent for each (`meta-ads-campaign.test.ts:112,116,128,140`).
- **Spend cap:** the campaign is created with `spend_cap` equal to `capPerCampaign`, in minor units. Before anything is created, `checkMoney` (`ads-campaign.ts:72-84`) refuses a brief whose budgets can spend more than the cap, a cap below `min_campaign_group_spend_cap`, and an ad set below `min_daily_budget`. Each refusal is tested.
- **Start only on his decision:** without `--decision`, `start` sends nothing and prints the ask line. With it, `start` reads the whole campaign back from Meta, recomputes the hash, and `decision.owner` must accept that exact key before any request (`ads-commands.ts:99-104`). A changed `spend_cap` on Meta is refused with no POST (test line 385-388). Ads and ad sets go ACTIVE first, the campaign last.
- **Account limit:** `start` needs the account's `spend_cap > 0` or `is_prepay_account === true` (`ads-commands.ts:106-107`). The account with no limit is refused with no POST; the prepaid account with no limit starts (AR-D803, tests 420-434).
- **Brief path stays inside the project:** absolute paths, `..`, a missing file, a folder, a symlink and a hard link are each refused and tested. A symlinked folder partway down the path is also caught, because `realpathSync(path) !== path`.
- **Resume makes no duplicates:** each id is written to the record as soon as Meta returns it. The test cuts creation at the picture step and the creative step, and the retry only creates what was missing (`["adcreatives","adcreatives","ads","ads"]`). A changed brief is refused.

**Line budget:** No. The ticket's Decisions on main hold AR-D798, AR-D799 and AR-D803 only. They record neither the "about 250" that roadmap 126 and the ticket's Scope ask to be recorded there, nor the actual +440 (1190 → 1630). The worker raised this in its final message with a reason: it is the measured size of the checks the ticket requires. The raise needs your decision before or at the merge.

## Notes
- (risk) packages/marketing-meta/src/ads-commands.ts:47-53: `readBack` reads only the first page of `<campaign>/adsets` and `<campaign>/ads`, and Meta returns 25 per page by default. `start` turns on every ad and ad set in the record (`kept.ids`), not the ones read back. In a campaign with more than 25 ads or ad sets, `show` would leave some out, so would the hash, and `start` would still turn them on. The fake API does not paginate, so no test covers this.
- (risk) packages/marketing-meta/src/ads-commands.ts:58-66: the hash leaves out the campaign's `objective`, `special_ad_categories` and status, each ad's and ad set's `status`, the ad's `adset_id`, and `dsa_payor`/`dsa_beneficiary`. A change on Meta to one of these between `show` and his yes keeps the same key.
- (risk) packages/marketing-meta/src/ads-commands.ts:102-110: `start` never checks again that the campaign's `spend_cap` read back from Meta is set and at most `capPerCampaign`. Only the hash protects it, so if the owner approves a new `show` after the cap was changed on Meta, the campaign starts above the project cap.
- (risk) packages/marketing-meta/src/ads-campaign.ts:94-120: a create that Meta carried out but whose answer never arrived leaves no id in the record. The next `ads create` makes a second paused object, which `discard` never deletes. No money moves because it stays PAUSED and `start` only activates ids in the record. The earlier post writes (123) record such a case as unknown instead.
- (security) packages/marketing-meta/src/ads-brief.ts:47: Node's `JSON.parse` error quotes the first ~10 characters of the file. So `arthur meta ads create <a non-JSON file in the checkout>` prints the start of that file, a project `.env` for example. The env guard refuses `.env` written plainly in the command, so this only works by getting around the guard.
- (minor) packages/marketing-meta/src/ads-commands.ts:102-105: `decision.owner` uses up the decision before the account check. An account refused for having no limit costs the owner a fresh decision.
- (minor) packages/marketing-meta/docs/marketing-meta.md:48: "The campaign commands come with entry 126" reads as if they were still to come, now that they ship.

## Checks (all on 2e4c9c6d)
- `npm run check`: tsc, clean.
- `npm test`: 2088 tests, 2023 pass, 0 fail, 0 cancelled, 65 skipped. My first run's grep missed the summary lines, so I ran it again; this is the second run.
- `npm run mutate`, run twice: the first stopped at 70 mutants, 70 caught, 0 survived, 30 not run (time). The rerun on the same commit finished at 100 mutants, 100 caught, 0 survived, 577 not run (--max 100).
- Two mutations by hand, made together, then `meta-ads-campaign.test.ts` run: 9 pass, 2 fail, so both were caught. I removed the hard-link check (`stat.nlink > 1`), which the path test caught. I dropped the spending-limit half of the account condition, which the start test caught. Both restored with `git checkout -- packages/marketing-meta/src`; `git status` is clean.
- Free inodes (`df -i /`): 5.22M at the start, 4.86M during the first test run, 5.28M after the second run and 5.28M after mutate. None of my runs left a lasting drop.

PASS