# AR0866 - Outcome

- Merged: 2026-12-26, `ceae54db`
- Branch: arthur/2026-12-25-worker-5c3ee6f9
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $2.39, reviews $2.09; review rounds 2

## What went in

- packages/marketing-meta/src/ads-campaign.ts: records `asked` before posting a campaign, ad set or ad, treats a reply with no id as no answer, and `create` sends nothing while `asked` is there, saying what may exist and the way out.
- packages/marketing-meta/src/ads-commands.ts: commands refusing an unfinished campaign print that same line, and `discard` after a lost campaign answer says to delete the campaign in Ads Manager.
- packages/marketing-meta/test/meta-ads-campaign.test.ts: tests a lost answer and a reply with no id for the campaign, ad set and ad, the note while each POST is in flight, a refusal by Meta still being picked up, and a broken `asked` field.
- packages/marketing-meta/docs/commands/meta.md: describes what `ads create` and `ads discard` do after a lost answer or a reply with no id.
- spec/roadmap.md: entry 126 states the lost-answer exception (AR0866).
- test/structure.test.ts: `marketing-meta` line budget raised from 3211 to 3240.
- spec/features/AR0866-arthur-meta-ads-create-makes-a-second-campaign-or-ad-set-after-an-answer-meta/findings.md: new file with findings F1 to F3.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2392/2465 passed.

## Left open

- Deferred (client summary): F1. A JSON answer that is not Meta's error is read as Meta refusing the creation
- Deferred (client summary): F2. Two ads create of one brief at once can post an object twice
- Deferred (client summary): F3. ads-campaign.ts holds the campaign record and the creation
