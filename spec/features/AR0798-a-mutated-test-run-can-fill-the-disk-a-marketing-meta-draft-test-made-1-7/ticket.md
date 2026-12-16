# AR0798 - A mutated test run can fill the disk: a marketing-meta draft test made 1.7 million folders in its temporary folder, and nothing removes them

```json
{
  "id": "AR0798",
  "title": "A mutated test run can fill the disk: a marketing-meta draft test made 1.7 million folders in its temporary folder, and nothing removes them",
  "date": "2026-12-16"
}
```

## Description

A test run on the server filled its temporary folder with 1.68 million draft folders in four minutes, three times at once, and left them there: the root filesystem ran out of inodes (5530 free of 8323072, `df -i /` on 2026-12-16), so every later `npm test` failed and Arthur's own writes were at risk. This ticket finds which test or mutant does it, stops it, and makes sure a test run's temporary folder cannot outgrow a bound.

## Goal

Evidence, 2026-12-16 (times UTC):
- `/tmp/arthur-test-e291IZ`, `/tmp/arthur-test-fUI6jI` and `/tmp/arthur-test-3VkEma`, all made at 13:08, hold about 1.7 million inodes each (`du --inodes`); 148 other `/tmp/arthur-test-*` folders hold about 2300 each.
- In `/tmp/arthur-test-e291IZ/tmp/folder-mqUDCa/marketing-meta/drafts/shop/` there are 1,678,651 numbered draft folders (`1` to `1678647`), the first at 13:08, the last at 13:12; the project `shop` is the test projects' name in `packages/marketing-meta/test/`.
- Three checks ran at that time on this server (two reviews and a worker), which run `npm run mutate`; a mutant of the draft-number step (`packages/marketing-meta/src/drafts.ts`, the loop that takes the next free number) that never stops would make one folder per turn until the mutant's time ran out [INFERENCE: not yet reproduced].
- AR0742 and AR0732 are about processes a mutant's run leaves behind; nothing removes the files it leaves.
- Kind: fix

## Done means

- The cause is named in the worker's final message: the test or mutant that made the folders, reproduced in a temporary folder with a cap (`ulimit` or a count check), never on the real `/tmp` unbounded.
- The draft-number step cannot loop without bound: after a fixed number of tries it refuses with a line that names the drafts folder; a test fails before the change and passes after it.
- A mutant's test run that times out has its temporary folder removed by `npm run mutate`; a test shows the folder gone after a mutant killed for time.
- A test that makes read-only folders makes them writable again before its cleanup, so `rm -rf` of its temporary folder succeeds; four of the 2026-12-16 leftovers needed `chmod -R u+w` first.
- `npm run check`, `npm test` and `npm run mutate` pass on the tip.

## Scope

In:
- `packages/marketing-meta/src/drafts.ts`: a bound on the next-number loop.
- The mutate script (`scripts/` or where `npm run mutate` lives): remove a killed mutant's temporary folder.
- Their tests.

Out:
- Leftover processes of a mutant's run: AR0742, AR0732.
- Two `draft new` at once taking the same number: AR0795.

## Decisions

- 2026-12-16: Ticket approved by the owner: AR0798, a test run can no longer fill the disk, budget $10.48; the owner: "AR-D847 1, AR-D845 1, AR-D841 1, AR-D840 1, AR-D839 1, AR-D842 1" (AR-D847)
