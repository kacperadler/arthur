# AR0857 - A job transcript in its record keeps the long-lived Claude token unmasked, though the docs say the record is masked

```json
{
  "id": "AR0857",
  "title": "A job transcript in its record keeps the long-lived Claude token unmasked, though the docs say the record is masked",
  "date": "2026-12-23"
}
```

## Description

AR0855 writes the name `CLAUDE_CODE_OAUTH_TOKEN` in place of the token in what Arthur itself writes: a job's log, events and messages. The agent's own transcript, which omp writes inside the job's record, does not go through Arthur, so the docs' "a job's record and log" promises more than Arthur does. The docs name that exception, so the owner knows where a printed token can stay and for how long.

## Goal

The owner decides about a long-lived token from a true description of where it can end up.

- Source: AR0855's review of 2026-12-23 (PASS at aff244c9), its risk note; the AR0855 worker's final message says the same.
- Evidence, at aff244c9: `packages/core/src/wrapper.ts` starts omp with `--session-dir <record>/session`, so omp writes that folder; `docs/deploy.md:37` and `packages/core/docs/commands/config.md:26` say the value is replaced in "a job's record and log" without an exception.
- Not observed: that a printed token is raw in the transcript of a real omp is inferred from the code. The worker checks it first, with a made-up value, never a real token.
- What bounds it today: `.arthur/jobs`, the record and its `session/` are mode 700, and `arthur prune` or the merge removes the record with its transcript.
- Kind: docs

## Done means

- A run of the real omp in a temporary folder, its environment holding a made-up `CLAUDE_CODE_OAUTH_TOKEN` that a tool call prints, shows whether the transcript holds the raw value; the command and the result are in the worker's final message.
- If it does, `docs/deploy.md` and `packages/core/docs/commands/config.md` say that omp's own transcript, `<record>/session/`, is not masked, that this goes for every value they list, and that the record's prune removes it. If it does not, the docs stay and the ticket is dropped.
- `npm run check` and `npm test` pass.

## Scope

In:
- `docs/deploy.md`: the sentence on where the token's name is written.
- `packages/core/docs/commands/config.md`: "Where a value never goes".

Out:
- Masking the transcript itself: `--continue` resumes a job from it, and omp writes it while the agent runs. A change there is its own ticket, on the owner's word.
- The three lists of `host.secrets` that AR0855's review calls incomplete (`packages/orchestration/docs/commands/coordinator.md:44`, `packages/orchestration/docs/commands/decision.md:22`, `packages/session/docs/session.md:104`): what they describe is correct.

## Decisions
- 2026-12-25: Ticket approved by the owner: AR0857, check whether a job transcript shows a token whole and correct the docs, budget $5.21; the owner: "AR-D920 yes" (AR-D920)
