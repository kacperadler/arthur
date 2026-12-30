# AR0884 - Review 1

- Job: 2026-12-30-review-58b70a6a
- Branch: arthur/2026-12-29-worker-0c2c2b31
- Commit reviewed: 48a1b4a818134c446957bbcb64648dfa17f2cbe4
- Verdict: PASS

## Final message

No finding blocks the merge. I judged `58d18581..48a1b4a8` against the ticket as main holds it at `9d9764c7`, Decisions included. The marketing-meta line budget raise to 3800 is recorded there.

**Done means, point by point**
- **Marks before the first request:** `meta-writes.ts:85-86` sets `publishing` through `setState`, under `draft.lock`, before any request. This covers a Facebook post, a reel and Instagram. `schedule` marks Facebook only, since it sends nothing to Instagram.
- **Refusals during a send:** an edit, a drop, a second publish, a schedule and an unschedule are refused by `holding` (`draft-sending.ts:27`). The draft stays byte-identical and no decision is used. Nine send shapes test this.
- **Killed command:** `stop` (`draft-sending.ts:57`) turns the state into `unknown` and says to check `arthur meta posts`. That command lists both networks by default, so the hint holds for Instagram too. It is tested with a real process ended by SIGKILL.
- **Slot timer beside a live command:** tested with the publish running in a separate process. The timer changes and says nothing, and there is one `media_publish`.
- **"Is publishing" line:** it names the networks being sent to.
- **Docs:** "Drafts", "Writing", the Instagram verbs, the exit codes and the roadmap entries match the code. I found no stale line.

The files changed outside the Scope's list (`meta-delete.ts`, `meta-command.ts`, `marketing-meta.ts`, `spec/roadmap.md`) each have a reason in the worker's final message.

**Mutate survivors:** there are four, all "hunk reverted to the base", and none is a missing test.
- `instagram-slots.ts:22` and `meta-writes.ts:30` only bring back an unused `sending`.
- `meta-writes.ts:52` and `meta-writes.ts:140` bring back a `publishing` check that cannot be reached, because `holding` has already refused or settled that state.

## Notes

- (minor) packages/marketing-meta/src/draft-sending.ts:29: raw error when a draft is dropped at the same moment. If another process drops the draft between `draftAt` and `takeLock`, the lock file's write fails with a bare `ENOENT` instead of "does not exist". I read this from the code and did not reproduce it; nothing is sent.
- (minor) packages/marketing-meta/src/draft-sending.ts:5: the header comment does not mention `delete`, which also takes the hold briefly (`meta-delete.ts:32`).

## Checks

All ran on `48a1b4a8`.

| Check | Result |
|---|---|
| `npm run check && npm test` | type check passes; 2585 tests, 2519 passed, 0 failed, 66 skipped (no systemd user manager or no Unix sockets here) |
| `npm run mutate`, first call | mutants 66 to 165 of 165: 62 caught, 0 survived, 38 not run (time) |
| `npm run mutate`, second call, same commit | 100 mutants, 96 caught, the 4 survivors above, none left unrun for time |
| `draft-sending.test.ts` against the base's `src` | 15 of 17 fail, as the worker claims |
| Four test files (`draft-sending`, `instagram-writes`, `meta-reels`, `draft-command`) on the restored tip | 78 tests, 78 passed |

I also made nine mutations by hand and ran those four test files on each. All nine were caught:
- Instagram not marked on publish: 5 tests fail.
- Instagram marked on schedule too: 1 fails.
- Instagram not restored after Facebook refuses: 1 fails.
- `delete` not held: 3 fail.
- A killed send does not stop the next command: 2 fail.
- `settle` ignores a live holder: 11 fail.
- The slot is not checked again under the hold: 1 fails.
- A busy draft is logged by the timer: 2 fail.
- The reel's video id is not kept while `publishing`: 2 fail.

Every mutation was restored, and `git status` is clean. I did not run `npx arthur meta` itself, because this checkout has no `arthur.config.ts`. The tests run the plugin's command on the fake host, and nothing was sent to the real Meta.

PASS