# AR0769 - arthur dokploy env logs its first 4 words, so a secret typed in two typo shapes still reaches the logs

```json
{
  "id": "AR0769",
  "title": "arthur dokploy env logs its first 4 words, so a secret typed in two typo shapes still reaches the logs",
  "date": "2026-12-12"
}
```

## Description

AR0764 keeps the first 4 words of an `arthur dokploy` call in the event log and the activity log. Two typos still put a secret in its fourth word. This ticket keeps 3 words instead, as the owner decided (AR-D766).

## Goal

A secret typed by mistake reaches no log line and no `/log` reply. The styleguide says a secret's value is never printed.

Evidence:
- `packages/dokploy/src/dokploy.ts:48` registers `dokploy` with `loggedWords: 4`.
- `arthur dokploy env <app> set OTHER=s3cr3t` logs `["env", <app>, "set", "OTHER=s3cr3t"]`: the name and the value are one word, and it is the fourth.
- `arthur dokploy env set OTHER s3cr3t` (the app left out) logs `["env", "set", "OTHER", "s3cr3t"]`.
- Both shapes come from AR0764's review, F1. The owner picked 3 words (AR-D766): the variable's name leaves the log too.

- Kind: fix

## Done means

- `dokploy` registers with `loggedWords: 3`.
- `packages/dokploy/test/dokploy-setup.test.ts` also runs the two typo shapes above. It asserts that neither secret is in any line of `events.jsonl`, and that each `command-ran` keeps 3 words. The test fails with `loggedWords: 4` and passes with 3.
- `packages/dokploy/docs/commands/dokploy.md:9` says three words, and its examples show what three words keep.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/dokploy/src/dokploy.ts`: `loggedWords: 3`.
- `packages/dokploy/test/dokploy-setup.test.ts`: the two shapes, and the expected `args` cut to 3 words.
- `packages/dokploy/docs/commands/dokploy.md`: the line on what the logs keep.

Out:
- Both typos in one call (`env set OTHER=s3cr3t`, which has its secret in the third word).
- Cleaning lines already written.

## Decisions

- 2026-12-12: Source: F1 of AR0764
- 2026-12-12: Pre-approved by policy: fix from F1 of AR0764, 3 Scope files, budget $3 of the $3 cap
