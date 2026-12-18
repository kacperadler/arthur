# AR0812 - Review 1

- Job: 2026-12-18-review-aa947255
- Branch: arthur/2026-12-18-worker-8d735a0c
- Commit reviewed: 05d020576da82e2702592dbe9853bc1a0e819964
- Verdict: FAIL

## Final message

I found one finding, and it fails the branch: a code comment still says built entry 125 is to come, which the review criteria count as a reason to fail. Every changed status claim matches the code.

## Findings

1. **`packages/marketing-meta/src/marketing-meta.ts:92`** still says "`` `ads` comes with entry 125: { account: "act_<id>", capPerCampaign, payor, beneficiary, outcomes? }``". The ticket's Goal treats this same wording as stale in `arthur.config.example.ts:319-320` ("come with roadmap 125", "which is built"), and the branch rewrote that line. Entry 125 is built: `meta-command.ts` registers `ads status`, `ads targeting` and `stats`. So a code comment still says what the branch changed. The worker saw this line and left it as "where the field came from", outside the Scope. But the criteria fail a stale code comment in any file the Scope's Out does not name, and Out names only the Meta post limit. The fix is one word: "came with entry 125", the same change the worker made in `marketing-meta.md:58`.

## Status claims checked against the code
- **124, Instagram writes:** built. `packages/marketing-meta/src/instagram-post.ts` exists and calls `media_publish`.
- **125:** built. `SPEC` in `meta-command.ts` has `ads status`, `ads targeting` and `stats`.
- **126:** built. `SPEC` has `ads create`, `ads show`, `ads discard`, and `ads start` with `--decision`. This matches the vision's `create|show|start|discard` and the example config's wording.
- **127 to 129:** not built. `SPEC` has no command for an ad's insights and no `ads pause|resume|budget|end`.
- **133 to 135:** not built. `draft new` takes no `--kind`, `--video` or `--cover`.
- **`resources.md:74-75`:** matches the code. `disk-watch.ts:115` calls `host.collectEach("channel.alert", text)` and `disk-watch.ts:77` calls `host.collectEach("disk.reclaim")`. The worker's extra fix at line 75 is correct and in a Scope file.
- Line 73 keeps `collect("resources.disk", "local")`. That is correct, because `machine-disk.ts:38` uses `collect`.
- **`docs/commands/meta.md:13`** already said 125 and 126 are built and 127 to 129 are to come, so it needed no change.

## Notes
- (minor) `spec/roadmap.md:39`: "follow AR0770's 122 to 124" names groups of entries, not a status, so leaving it is right.

## Checks (on 05d02057)
- `npm run check`: `tsc` passed with no errors.
- `node --import @arthur/core/testing --test test/structure.test.ts test/readme.test.ts`: 21 tests, 21 passed, 0 failed. These hold the README's length and its Status line.
- As you asked, I did not run `npm test` (the full suite) or `npm run mutate`. The diff changes only docs and one comment, so there is nothing to mutate.
- I searched the README, `spec/vision.md`, the example config, `packages` and `docs` for "come(s) with roadmap/entry 122-126", "122 to 129" and `collect("channel.alert"|"disk.reclaim")`. Apart from the group names in the roadmap, the only stale line left is `marketing-meta.ts:92`.
- The ticket has no `findings.md` on the branch.

FAIL