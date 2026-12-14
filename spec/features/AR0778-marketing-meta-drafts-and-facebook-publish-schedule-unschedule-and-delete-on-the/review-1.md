# AR0778 - Review 1

- Job: 2026-12-14-review-39d72e2d
- Branch: arthur/2026-12-14-worker-46c93687
- Commit reviewed: 8fe4bf5540151f5c2bc76796629ba739140ef45e
- Verdict: FAIL

## Final message

I'm failing this branch on one finding: a write that gets no answer from Meta in time is not tested. The four things you asked me to weigh first all hold.

**What can hurt the owner, checked against the code**
- **Writes only on the owner's own yes, for that exact key.** `meta-writes.ts` `gate()` sends nothing without `--decision` and prints the ask line, exiting 1. With a decision, `decision.owner` must return `""` before `send()` runs. `refusal()` in `decision-use.ts` turns down:
  - another kind;
  - a question still open;
  - an answer by policy or by recommendation;
  - an answer without the owner's message;
  - a decision tied to a ticket or job;
  - any pick but option 1;
  - a key that is not among the ask's `--what`.
- **The key matches what is sent.** It is computed from the same in-memory draft and picture that are sent. So an edit after his yes changes the key, and there is no gap between the check and the send for a file to change in.
- **Used once.** The `used/<id>` file is written with `wx`. Its use is `meta <verb> ...`, which never matches `/^(merge|planned) /`, so a second use is always refused. The decision is spent before the request, so a failed write needs a new yes.
- **Tokens never printed.** `fail()` masks every token in `instance.hide` before the text is cleaned and cut. `print` masks the same list. A failed write rethrows the already-masked message and stores that same masked line in `draft.json`. `readPage` adds the Page's `access_token` to the list.
- **Nothing retries on its own.** There is no loop and no timer, and the daily check makes no writes.

## Findings

1. `packages/marketing-meta/src/graph-api.ts:60`: the mutant "hunk reverted to the base" survives. It removes the `unanswered` mark from a write that times out after 30 s. The tests pin `unknown` for a redirect, an unreachable server and an answer that is not JSON, but not for a timeout. Yet a timeout is the most likely real case of "no answer from Meta, the network recorded `unknown`", an edge case roadmap 123 names. With the mutation, a timed-out post is recorded `failed`, and the message says "it goes out again only on a new yes". That invites the owner to approve the same post again even though Meta may already have published it: a duplicate post. The review criteria count an uncaught mutation of a key behavior as a FAIL. The fix is a test whose fake Graph never answers: it waits the 30 s and checks the draft records `unknown`. (`AbortSignal.timeout` can't be faked with `mock.timers`.)

## Notes
- (security) `packages/marketing-meta/src/meta-writes.ts:96`: unschedule sends `DELETE` to `draft.states.facebook.id`, read from `draft.json`, a file a hand can edit. The key (`meta unschedule <p>/<n> <hash>`, as roadmap 123 defines it) does not cover that id. If that file is rewritten after the owner's yes, his approved unschedule deletes whatever post the new id names, a published one included. Whether a project's agent can write `.arthur/marketing-meta/` is [INFERENCE], not checked.
- (risk) `packages/marketing-meta/src/meta-writes.ts:104`: `delete` does not check that the post id starts with `<piece.page>_`, so a token that reaches several Pages can delete another project's post under the key `<project>/facebook/<id>`. The owner's yes still names that exact id.
- (minor) `packages/marketing-meta/src/drafts.ts:94`: the key holds 48 bits of sha256, as the roadmap says. Finding other content with the same key is out of practical reach.
- (minor) The other 7 survivors (`meta-page.ts:16`, three at `meta-page.ts:22`, `meta-writes.ts:134`, `decision-commands.ts:78`, `meta-command.ts:89`) change no behavior, as the worker explained. I agree.

## Checks (on 8fe4bf55)
- `npm run check`: pass, no output.
- `npm test`: 2050 tests, 1985 pass, 0 fail, 65 skipped.
- `npm run mutate`: 100 mutants, 92 caught, 8 survived, 659 not run (`--max 100`), none `not run (time)`. The survivors are the same 8 the worker listed.

FAIL