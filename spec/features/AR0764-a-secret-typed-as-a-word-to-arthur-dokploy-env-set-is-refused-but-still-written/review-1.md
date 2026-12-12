# AR0764 - Review 1

- Job: 2026-12-11-review-6158120c
- Branch: arthur/2026-12-11-worker-a46c7330
- Commit reviewed: 01415e0b3fce9284e0895146d3f32f44240a9656
- Verdict: PASS

## Final message

## Findings

None block the merge. The diff meets every point of the ticket's Done means:

- **Core field:** `packages/core/src/commands.ts:25-26` adds the optional `Command.loggedWords`. Line 63 makes registration refuse it the same way it refuses `inJob`. `packages/core/test/commands.test.ts` tests the refused values: -1, 1.5, `"4"`, NaN, Infinity, null and true. It also checks that 0 and 4 register.
- **The cut:** `packages/core/src/cli.ts:50` logs `args.slice(0, command.loggedWords)`. When the field is absent, `slice(0, undefined)` keeps every word. In `cli.test.ts`, `echo` has no `loggedWords` and still logs all of `["a b","c","s3cr3t"]`. `boom` set to 1 and `quiet` set to 0 are cut.
- **dokploy:** `packages/dokploy/src/dokploy.ts:48` sets `loggedWords: 4`. The core strips `--project` before `args`, and every other flag takes a word of its own, so a well-formed `env <app> set <NAME> <value>` always has the value at position 4 or later. The test covers both the plain call and `--instance x`, and checks that neither `s3cr3tAsWord` nor `s3cr3tAfterFlag` appears in `events.jsonl`. The activity day file is built from the same event `args`, so it gets the same cut.
- **Docs:** the parenthesis at `dokploy.md:77` no longer says the value is logged. A search for the old wording ("Arthur's logs", "logs keep", "would keep") finds nothing left in packages, docs or the roadmap. `plugin-api.md` updates the `Command` and `command-ran` rows and adds a change entry; `help.md` lists the new refusal.
- **Outside the Scope:**
  - The `labels.test.ts` isolation fix (F2) is outside the ticket; the final message explains it.
  - The wording changes to the coordinator role, the roadmap and the refusal are needed so no line still says the logs keep the value.
- **Line budgets:** core goes 7682 → 7684 and dokploy 899 → 900; the final message gives both raises. No source file in the diff moved into yellow.
- **The 4-word count:** left as the ticket asks (F1, open with the owner, AR-D766). I did not count it against the branch.

## Notes
- (minor) packages/core/src/commands.ts:63: equivalent survivor. Changing the default `words = 0` to `= 1` survives mutate. The default only feeds the check on the next line, and 0 and 1 both pass it; `cli.ts` reads `command.loggedWords` directly. No test can catch it, so it is no missing test.

## Checks (on 01415e0b)
- `npm run check`: `tsc` clean.
- `npm test`: 1997 tests, 1932 pass, 0 fail, 0 cancelled, 65 skipped, exit 0. I ran it twice; the first run's filter hid the summary, so only the second gives the counts.
- `npm run mutate`: 27 mutants, 26 caught, 1 survived (`commands.ts:63`, `= 0` to `= 1`, the equivalent survivor above).

PASS