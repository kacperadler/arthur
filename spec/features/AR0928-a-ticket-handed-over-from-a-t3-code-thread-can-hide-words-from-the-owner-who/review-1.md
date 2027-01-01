# AR0928 - Review 1

- Job: 2027-01-01-review-5aa2b6e6
- Branch: arthur/2027-01-01-worker-a207ed92
- Commit reviewed: 9375fa10eb2df3d551fed92385ae83814776cb57
- Verdict: PASS

## Final message

No finding blocks the merge.

- **Done means:** `ticket_new` refuses comments, section-name headings and unclosed fences in every argument before it writes, and ordinary text has its rows. The Effort test runs both real plugins with no import between them, and `mcp.md` lists the refusals.
- **Extra refusals:** HTML, links, tables, formulas and invisible characters go beyond the named points. They follow the ticket's Goal and Description, and the final message discloses them.

## Notes

- (risk) packages/t3code/src/hand-over.ts:106: The search for underlined headings slows down sharply on many underline lines. For each `-` or `=` line it walks back over the paragraph and rebuilds its words. `a\n-\n` repeated took 0.2 s at 1,200 characters, 1.0 s at 2,400 and 6.9 s at 4,800, and the limit is 20,000. Such a call would block that thread's MCP server; nothing is written meanwhile.
- (risk) packages/t3code/src/hand-over.ts:93: A long run of spaces inside a closed fence passes. I tried `x`, 400 spaces, then `hidden`. A viewer that scrolls code sideways would show the last word only after scrolling; I tried no viewer.
- (bug) packages/t3code/src/hand-over.ts:141: Some ordinary language names after a fence are refused. `objective-c` and `shell-session` fail on the hyphen, and `typescriptreact` on its length. For `objective-c` (11 characters) the message about "at most 12 characters" misleads.
- (minor) packages/t3code/src/hand-over.ts:140: A closed fence indented four spaces under `1.` or `10.` is refused, though that is common Markdown. This is disclosed, documented, and the message says what to do.
- (minor) packages/t3code/src/hand-over.ts:33: A sentence with two dollar signs and a `%` can be taken for a formula, such as `$HOME is 5% of ($PATH`. Backticks get it through.
- (minor) packages/t3code/src/hand-over.ts:96: Emoji joined by a zero-width joiner, such as a family emoji, are refused as a character that shows as nothing.
- (minor) test/t3-thread.test.ts:88: The Effort test catches drift only for the wordings it lists. Adding `low` beside `high` in orchestration's pattern passes it, as no row has `Effort low` without a colon. The two patterns are identical today.
- (minor) test/structure.test.ts:65: The raise of `t3code` from 800 to 850 is allowed by the Scope. Its reason still has to go into the ticket's Decisions, as the worker says.

## Checks, on 9375fa10

- **`npm run check && npm test`:** `tsc` gave no errors. 2797 tests: 2731 passed, 0 failed, 66 skipped (the printed reasons: no systemd user manager, no Unix sockets in the sandbox). This matches the worker's counts.
- **`npm run mutate`:** a review's run, mutants 101 to 200 of 227: 100 caught, 0 survived. The worker reports all 227 caught with `--max 400`; I did not repeat that run.
- **Mutations by hand:** 16 tried, 15 caught.
  - In `hand-over.ts`, all 14 were caught. They covered the comment check, invisible characters, list marks before a heading, line breaks, fence end, indent and length, leftover backticks, and the Effort pattern.
  - In orchestration's Effort pattern, 1 of 2 was caught. The survivor is the `low` case in the notes.
- **Probe of `check`:** I ran about 80 texts through it (hidden forms, ordinary text, long input). The notes come from it. No form named in Done means got past.
- **`arthur mcp --help`:** run in a temporary folder with orchestration and t3code; exit 0, and it prints the new refusals.
- **Effort pattern:** it reads the same in `hand-over.ts` and in `packages/orchestration/src/plans.ts`.
- **Not tried:** GitHub's or T3 Code's viewer, and the worker's markdown-it comparison, which is not in the branch.
- **Checkout:** every mutation was restored, and `git status` is clean.

PASS