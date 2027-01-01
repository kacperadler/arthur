# AR0922 - A Dokploy deploy, a new app or an env change needs the owner's recorded decision

```json
{
  "id": "AR0922",
  "title": "A Dokploy deploy, a new app or an env change needs the owner's recorded decision",
  "date": "2026-12-30"
}
```

## Description

Arthur refuses a write to Dokploy from an agent unless the owner's yes to that write is recorded, as it already does for Meta posts. Today only the coordinator's prompt holds the rule.

## Goal

A change of production is held by code. Found by the AR0903 plan, section "Hard rules".

- Kind: security

## Done means

- `upload`, `deploy`, `create`, `setup`, `env`, `source`, `postgres create` and `postgres backup` are refused from an agent's session without `--decision <id>`, before any call to Dokploy.
- The decision counts only when the owner answered it himself, picked its approval, and it names that command, app and instance; it is spent once. For `env` it names the variable, never its value.
- Reads need none, and the owner's own terminal needs none.
- Each write has a test that fails when its check is removed; the docs and the coordinator's role line say the new way.
- The role line is one sentence, and merges only where AR0903's measurements allow it.
- `npm run check`, `npm test` and `npm run mutate` pass, and each survivor is caught or named as equivalent.

## Scope

In:
- `packages/dokploy/`, and orchestration's decision kind if `outside` does not fit.
- One sentence in `packages/orchestration/roles/coordinator.md`.

Out:
- GitHub and YouTrack writes, which can be undone (the plan's recommendation).

## Decisions

- 2026-12-30: Source: found by the AR0903 plan, asked by the owner.
- 2026-12-30: The owner wants this rule held by code (AR-D1009).
- 2026-12-31: Ticket approved by the owner: AR0922, a Dokploy write needs the recorded yes of the owner, budget $8.64; the owner: "AR-D1023 1" (AR-D1023)
- 2027-01-01: Line budget of `dokploy` 900 to 950 (945 lines counted); `orchestration` stays at 3950, full to its last line.
- 2027-01-01: A review's budget goes from $2 to $3; a larger budget of a big change stays as it is; the owner: "AR-D1040 1" (AR-D1040)
- 2027-01-01: Merge AR0922 (a Dokploy deploy, a new app or an env change needs his recorded yes) into main; the owner: "AR-D1042 1, AR-D1043 1, AR-D1044 1" (AR-D1044)
