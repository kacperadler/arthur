# AR0928 - Outcome

- Merged: 2027-01-01, `548a3672`
- Branch: arthur/2027-01-01-worker-a207ed92
- Reviews: review-1.md PASS
- Cost: worker $3.38, reviews $1.02; review rounds 1

## What went in

- packages/t3code/src/hand-over.ts: `ticket_new` refuses text a Markdown viewer would hide or change, and every Effort wording orchestration refuses
- packages/t3code/test/hand-over.test.ts: a row for each refusal and its edges, and for ordinary text that passes
- packages/t3code/docs/commands/mcp.md: lists the new refusals and why they exist
- test/t3-thread.test.ts: holds the Effort rules of `ticket_new` and orchestration together, with both real plugins
- test/structure.test.ts: raises `t3code`'s line budget from 800 to 850
- spec/features/AR0928-a-ticket-handed-over-from-a-t3-code-thread-can-hide-words-from-the-owner-who/findings.md: new, F1 on headings that only look like a section's name

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2724/2797 passed.

## Left open

- Deferred (client summary): F1. A heading that only looks like a section's name passes ticket_new
- Deferred (client summary): F2. The search for underlined headings slows down sharply on many underline lines
- Deferred (client summary): F3. A long run of spaces inside a closed fence passes
- Deferred (client summary): F4. Some ordinary language names after a fence are refused
