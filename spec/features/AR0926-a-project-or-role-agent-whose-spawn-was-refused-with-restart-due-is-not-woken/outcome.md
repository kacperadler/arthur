# AR0926 - Outcome

- Merged: 2027-01-01, `51673d65`
- Branch: arthur/2027-01-01-worker-b5ebc3a5
- Reviews: review-1.md PASS
- Cost: worker $4.23, reviews $1.03; review rounds 1

## What went in

- `docs/plugin-api.md`: the `actor` row names session (`arthur restart` and its restart guard) among those who ask, beside main's schedule entry.
- `packages/session/docs/session.md`: "The restart guard" says what is kept of a refusal, when the message goes out and to whom; the state folder's list names `refused/`.
- `packages/session/src/refused.ts`: keeps what the restart guard refused a project or role agent, one file per agent, and sends each one message at the next start with no restart due, then removes the record.
- `packages/session/src/restart-guard.ts`: the guard's spawn check hands each of its refusals to `keepRefused`, a broken note's included.
- `packages/session/src/session.ts`: passes the sessions to the guard and, at start, tells the refused agents once the code is noted and no restart is due.
- `packages/session/test/refused.test.ts`: tests what is kept and what is not, the single message per agent, a start that leaves a restart due, and broken or unknown records.
- `test/structure.test.ts`: the line budget of `session` goes from 1062 to 1150, as the ticket's Decisions record.

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2780/2853 passed.

## Left open

- Deferred (client summary): F1. an intermittent test drops the child's stderr
