# AR0778 - Review 2

- Job: 2026-12-14-review-e7112bde
- Branch: arthur/2026-12-14-worker-46c93687
- Commit reviewed: 060efac5168402f74fd8bc0bea8e53839ed54054
- Verdict: PASS

## Final message

I found nothing that blocks the merge. The new timeout test covers a write Meta never answers, and I found no way for a Meta write to go out without your own `outside` decision for that exact key, be used twice, or print a token.

**Review 1's finding is fixed.**
- **No answer from Meta:** `packages/marketing-meta/test/meta-timeout.test.ts` scripts the fake's `feed` route as `"hang"` (`fake-graph.ts:106` returns without ever answering). So the client's own 30 s timeout (`AbortSignal.timeout`) is the only way the request ends. The test checks the exact thrown line ("facebook recorded unknown ... nothing retries on its own") and that `draft.json` holds `{ state: "unknown", line }`.
- **The mutation now fails the test:** I removed the `, true` mark at `graph-api.ts:60` by hand and ran the file alone. It failed after 30 s (`fail 1`): the draft was recorded `failed` with "it goes out again only on a new yes". I restored the line with `git checkout -- packages/marketing-meta/src/graph-api.ts` and the checkout is clean.
- **Nothing retries:** `meta-writes.ts` `going()` sends once and records `unknown` or `failed` in its single catch. There is no loop, timer or second send. Your decision is spent in `gate()` before the send, so any second attempt needs a new yes.

**Other ways a write could hurt you, checked in the diff:**
- **Only your own `outside` answer for that key:** `gate()` (`meta-writes.ts:36-43`) sends nothing and exits 1 without `--decision`. With one, it calls `decision.owner` with `kind: "outside"` and the full key, and throws unless the answer is `""`. `refusal()` turns down:
  - a decision of another kind (either way);
  - a question that is not answered;
  - an answer by policy or by recommendation;
  - an answer without your message;
  - a decision tied to a ticket or job;
  - any pick but option 1;
  - a key not in `ask.what`.
- **The key matches what is sent:** it is hashed from the same in-memory draft and picture that are sent, so an edit after your yes changes the key.
- **Used once:** the `used/<id>` file is written with `wx`. A use like `meta ...` never matches `/^(merge|planned) /`, so a second use is always refused.
- **Tokens:** `fail()` masks every token in `instance.hide`, which now includes the Page token that `readPage` returns (F3 of AR0774). A failed write stores and rethrows that already-masked line.

## Notes
- (security) `packages/marketing-meta/src/meta-writes.ts:94`: unschedule sends `DELETE` to `draft.states.facebook.id`, read from `draft.json`, a file anyone with write access can edit. The key (`meta unschedule <p>/<n> <hash>`, the roadmap's shape) does not cover that id, so an id rewritten after your yes would delete whatever post it names. Review 1 raised this, but that review failed, so the merge will not file it unless this note does.
- (risk) `packages/marketing-meta/src/meta-writes.ts:103`: `delete` does not check that the post id belongs to the project's Page (`<piece.page>_...`). A token that reaches several Pages could delete another Page's post, though only under a key naming that exact id. Also carried over from review 1.
- (risk) `packages/orchestration/src/decision-use.ts:35`: the decision's project comes from its id prefix, not from the project the write is for. Run as the coordinator, a decision from project B's log whose `--what` names `shop/1` would let a write to `shop` through. The key you approved does name `shop/1`, so this is only a gap against the roadmap's "a decision of another project". The test at `decision-use.test.ts:297` covers a key naming another project, not a decision from another project's log.
- (risk) `test/structure.test.ts:48`: orchestration's line budget rises 3324 → 3336 (+12). Roadmap 123 says "about 8 lines, recorded in the ticket's Decisions", and the ticket's Decisions do not record it.
- (minor) `packages/marketing-meta/test/meta-timeout.test.ts:49`: the test does not check that the fake saw exactly one `feed` POST (`graph.seen`). "Nothing retries" holds because the code has no retry, not because this test would catch one.
- (minor) The 7 mutate survivors (`meta-page.ts:16`, three at `meta-page.ts:22`, `meta-writes.ts:134`, `decision-commands.ts:78`, `meta-command.ts:89`) change no behavior, as the worker and review 1 said; same set as the worker's.

## Checks (on 060efac5)
- `npm run check && npm test`: tsc passes with no output; 2051 tests, 1986 pass, 0 fail, 65 skipped.
- The timeout mutation by hand (above): `fail 1` with it, restored after.
- `npm run mutate`: the first call stopped at the time limit (80 mutants, 76 caught, 4 survived, 20 not run (time)). The rerun on the same commit finished: 100 mutants, 93 caught, 7 survived, 659 not run (`--max 100`), none left `not run (time)`. The `graph-api.ts:60` mutant is caught.

PASS