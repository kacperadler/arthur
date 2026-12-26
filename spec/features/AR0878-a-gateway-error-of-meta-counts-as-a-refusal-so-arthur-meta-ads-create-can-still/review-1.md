# AR0878 - Review 1

- Job: 2026-12-27-review-252b1e09
- Branch: arthur/2026-12-26-worker-0ed464c6
- Commit reviewed: 5db465699491458c444e2bd00846bc3004c0455d
- Verdict: PASS

## Final message

No finding blocks the merge. A 5xx JSON answer without Meta's `error` object is now thrown as `unanswered`, and the next `ads create` sends nothing. Meta's own 5xx errors (those with an `fbtrace_id`) and answers below 500 are read as before. The diff stays in the three Scope files, and `meta.md` is updated in each place that lists lost answers.

## Notes

- (minor) packages/marketing-meta/src/graph-api.ts:105: more wording changed than the one difference the worker names. The ticket asks for the text "as today", but the new line has its own code expression (`Number(code) || response.status`) and skips the later branches. For a 502 without `fbtrace_id`, comparing base with tip:
  - code `"1234"` as a string: `error 502`, now `error 1234`
  - code `0`: `error 0`, now `error 502`
  - code 190: loses the token-renewal line
  - `error_user_msg`: no longer printed

  These are rare gateway bodies, and the cause is right in each.
- (minor) packages/marketing-meta/src/graph-api.ts:105: replacing `Number(code) || response.status` with the final throw's `typeof code === "number" ? code : response.status` fails no test in `meta-ads-campaign.test.ts`. That form would also keep today's text for the string and `0` codes.
- (minor) packages/marketing-meta/src/graph-api.ts:105: Meta's error object is recognised only by `fbtrace_id`. If Meta ever sent a 5xx without one, it would count as unanswered. That is the safe side for `ads create`, but a throttle sent that way would no longer make the Instagram slot timer try again. I have no evidence that Meta does this.
- (minor) packages/marketing-meta/test/meta-ads-campaign.test.ts:384: the lost answer is tested only on the campaign's creation. Ad sets, ads, `ads start` and posts get it through the same `request` function, as the worker says.

## Checks

All ran on 5db465699491458c444e2bd00846bc3004c0455d.

- **`npm run check && npm test`:** the type check passed. Of 2529 tests, 2463 passed, 0 failed and 66 were skipped. The skip reasons shown are no systemd user manager and no Unix sockets in this sandbox. The structure test passed, and `graph-api.ts` is not listed as yellow.
- **`npm run mutate`:** 9 mutants, 9 caught, 0 survived.
- **Mutations by hand on line 105**, run against `meta-ads-campaign.test.ts` and restored afterwards:

| Mutation | Result |
|---|---|
| line removed | 4 tests fail |
| any `error` value accepted as Meta's | 3 fail |
| `fbtrace_id` check dropped | 2 fail |
| `>= 500` to `> 500` | 1 fails |
| `>= 500` to `>= 499` | 1 fails |
| code expression changed to the final throw's | none fail (second note) |

- **Base against tip:** I sent 15 answers from a loopback server to both versions of `send`.
  - All 12 gateway 502 bodies gave `unanswered` on the tip, including `null`, `[]`, a plain string and `error: null`.
  - Meta's own 500 errors with codes 1 and 17, and a 499, gave the same cause and text on both.
  - The token stayed masked.
  - My first run of this comparison overlapped the mutations and was void; these results are from the rerun on the clean commit.
- **Real Meta API:** the new tests use the local fake server, and I made no call to Meta.

PASS