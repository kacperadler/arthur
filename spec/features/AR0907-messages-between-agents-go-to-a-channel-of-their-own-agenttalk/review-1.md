# AR0907 - Review 1

- Job: 2027-01-01-review-1b2c4c01
- Branch: arthur/2027-01-01-worker-f2efd3c3
- Commit reviewed: ae9d861f9d2043fc1d7f0ce6a74daefd99d4b1e7
- Verdict: PASS

## Final message

No finding blocks the merge.

The merge resolves both conflicts correctly. `docs/plugin-api.md` keeps `t3code` and the `agentTalk` text. The `orchestration` budget is 4050, as the ticket's Scope and its Decision of 2027-01-01 say.

Each Done means point of the ticket holds in the code and is tested:
- **Tells:** each goes whole, with secrets redacted, by the sender's bot to the agents' channel.
- **Replies:** a reply to a turn of tells alone goes there too. It goes to the agent's own channel after an ask, with a message of the owner or of Arthur in the turn, or at hop 4.
- **Refusals:** a tell refused at the limit sends a notice to the sender's own channel.
- **Silent mode:** it does not hold the agents' channel.
- **Without the option:** a test holds the events as they were.
- **Text:** both role files have the line, and the docs and the example config describe the option.

## Notes

- (minor) packages/orchestration/src/inbox.ts:174: an equivalent mutant survives. `survived: packages/orchestration/src/inbox.ts:174: hunk reverted to the base` only puts back the outer `const { channel, ...spot } = noticeAt(chat);`, which the inner declaration shadows, so nothing changes at run time. Applied by hand, `tsc` refuses it (TS6133, `spot` never read), so no test is missing.
- (minor) packages/orchestration/src/inbox-extension.ts:127: files outside the plan's T4 list. The branch also changes this file, `decision-commands.ts` and `silent.ts`. The worker's message says what each does (they mark the turn), and the approved rule on `decision ask` and `silent ask` needs them.
- (minor) spec/vision.md:248: adds to F1. This line still says the owner "reads along in each chat", which is not so with `agentTalk` set. It is the owner's text.
- (minor) packages/telegram/docs/telegram.md:39: stale line in a package the Scope puts out. It says silent mode holds every notice but a blocked job's. That was already incomplete before this branch (`decision`), and now `agentTalk` passes too.

## Checks, on ae9d861f

- **`npm run check && npm test`:** passed. 2797 tests, 2731 passed, 0 failed, 66 skipped (no systemd user manager, or Unix sockets refused here). This matches the worker's counts.
- **File sizes:** `inbox-extension.ts` (207) and `orchestration.ts` (220) are yellow. Both files were already over 200 lines on the base (201 and 203 by `wc -l`), so the branch moved neither into yellow.
- **`npm run mutate`:** the review's run, mutants 14 to 113 of 113, took three calls until none was left unrun. Result: 100 mutants, 99 caught, 1 survived, the equivalent one above. The command exits 1 because of it.
- **Mutations by hand:** 15, all caught by the package's tests, each restored. They covered:
  - the hop limit moved by one, the ask mark ignored, and the owner's or Arthur's message ignored;
  - another plugin's bot used, the ask cleared on a retry, and the ask never cleared;
  - silent mode holding the reply, and holding the tell;
  - `silent ask`, `decision ask` and `class propose` not marking the turn;
  - the refusal notice missing, and sent without the option;
  - the tell unredacted, and cut.
- **Command line, in a temporary folder:** with a valid `agentTalk`, `arthur agent --help` prints the page with its new section. Without `place`, the config is refused: `orchestration.agentTalk: expected { plugin, place }, each a non-empty string, got an object`. `arthur config check` is refused inside a job, so I did not run it.
- **Stale lines:** I searched `agent tell`, `reads along`, `agentTalk`, `silent ask`, `coordinator.silent` and `morningReport` in `*.md`, `*.ts` and `*.mmd`, leaving out `spec/features` and some test files. I found only the two stale lines noted above.
- **Not run:** a live exchange on Discord or Telegram. I read how both plugins route these events in their code.
- **Checkout:** clean at the end, and no process I started is still running.

PASS