# AR0930 - Review 1

- Job: 2027-01-02-review-a216b7db
- Branch: arthur/2027-01-02-worker-53e26c26
- Commit reviewed: b1e382d75e8b87751772d735936890e3934973fd
- Verdict: PASS

## Final message

No findings that block the merge. Every Done means point holds on `b1e382d7`.

- **Refusal:** `packages/orchestration/src/decision-commands.ts:99` refuses an agent's `plan` question with a `--ticket` and no `--budget` before anything is written. It names `--budget <usd>` and `arthur stats budget`. The tests cover the coordinator's, a project agent's, a role agent's and a removed agent's session.
- **Location of the check:** it sits in `decision-commands.ts`, not in `decision-writes.ts` as the Scope says. The worker's reason holds: `ask()` does not know the session.
- **Owner's terminal and older approvals:** the terminal may still leave the budget out, and a ticket approved with no recorded budget still starts. Each has a test.
- **`..` paths:** the budget checks read a path as written and as normalized. The core accepts only a file at HEAD, so a path that ends at a folder cannot slip past.
- **Texts:** every current refusal, help page and role line that names `arthur decision ask --kind plan` for a ticket has `--budget <usd>`. The hits without it are old tickets, plans, reviews and retros, plus the texts that describe this refusal.
- **Evals:** the `audit-autopilot` and `retro` patterns accept the command with `--budget`, so no scenario needed a change.
- **Size:** `plans.ts` is yellow at 205 lines, with the reason in the final message. The budget raise to 4150 is in the ticket's Decisions on main.

## Notes

- (risk) packages/orchestration/src/plans.ts:88: a committed symlink escapes the approved budget. Adds to F1: the worker only inferred this, and I confirmed it. With SH0001 approved at $3, `Ticket: spec/features/SH0002-logo/link.md`, a committed symlink to `../SH0001-cart/ticket.md`, started a worker at $4. Normalizing the path in `taskTickets`, as F1 suggests, would not catch it.
- (minor) packages/orchestration/src/decision-commands.ts:99: no test asks a plan question from an agent's eval kernel, which has no `ARTHUR_ORCHESTRATION_FOLDER`. Replacing `inAgent(sessions)` here with a check of that variable alone passes the three test files I ran for it (`approved-budget`, `plans`, `decision-use`). The same mutation inside `inAgent` is caught by `process-session.test.ts`.

## Checks

All ran on `b1e382d7`. The tree was clean after each, and no test or mutate process was left running.

| Check | Result |
|---|---|
| `npm run check` | passes |
| `npm test` | 2883 tests: 2817 pass, 0 fail, 66 skipped (no systemd or Unix sockets in this sandbox) |
| `npm run mutate` | 51 mutants, 47 caught, 4 survived; the first call ran out of time with 18 not run, the second finished them |

**Mutate survivors:** they are the same four the worker named, and I agree that none changes behaviour.
- `spawn-rules.ts:83` reverted is the same condition, written inline.
- The three at `plans.ts:92` cannot differ, because the folder and id come from one match with two groups.

**Mutations by hand:** 11 in all. Ten were caught:
- In the refusal: the kind, ticket and session conditions each dropped, the refusal disabled, and a removed agent not counted.
- In `inAgent`: the variable alone, and `sessionOf` alone.
- In the paths: as written only, normalized only, and `committed` as written only.

The eleventh is the minor note above.

**Throwaway test, since removed:**
- **Paths:** I tried eight forms. The symlink started a worker. `./…/../SH0001-cart/./ticket.md` was refused for the budget. The core refused the other six as no file at HEAD: an absolute path, `../shop/…`, `..` without `./`, a symlinked folder, and a folder with and without a trailing slash.
- **Arguments:** an empty or `0` `--budget`, an empty `--ticket` and an unknown ticket were all refused.

**Help pages:** `npx arthur ticket --help` prints the new text. `arthur decision`, `plan` and `coordinator --help` do not load here because this checkout has no `arthur.config.ts`, so I read those pages' changes in the diff instead.

PASS