# AR0824 - The owner config loads the develop plugin, so arthur plugin new and arthur eval exist on this server

```json
{
  "id": "AR0824",
  "title": "The owner config loads the develop plugin, so arthur plugin new and arthur eval exist on this server",
  "date": "2026-12-19"
}
```

## Description

The develop plugin is built, but the owner's `arthur.config.ts` does not load it, so `arthur plugin new` (a new plugin from the template) and `arthur eval` (the coordinator's eval scenarios) do not exist on this server. Loading it with the example's settings adds both commands. The config is his file, so the change goes in only on his word.

## Goal

AR0817's findings.md, F1: `arthur plugin new` does not exist on this server because the develop plugin is not in `arthur.config.ts`.

Evidence (2026-12-19, ~09:45):
- `arthur --help`: the command list has no `plugin` and no `eval`.
- `arthur.config.ts`: no `@arthur/develop` import and no `develop(` line; `packages/develop` exists.
- `arthur.config.example.ts:29` imports `develop`, and `:435-440` lists `develop({ evals: { runs: 3, baseline: "evals/baseline.json" } })`.

- Kind: chore

## Done means

- `arthur.config.ts` imports `develop` from `@arthur/develop` and lists `develop({ evals: { runs: 3, baseline: "evals/baseline.json" } })` among its plugins; `arthur config check` passes.
- Once `arthur run` has restarted on it, `arthur --help` lists `plugin` and `eval`, and `arthur plugin new --help` prints its page.

## Scope

In:
- `arthur.config.ts` (the owner's, not committed): one import and one plugin block, on his word.

Out:
- No code change.
- Running any eval: the command only becomes available.

## Decisions

- 2026-12-19: Source: F1 of AR0817; the owner asked for it on 2026-12-19 ("Add develop")
- 2026-12-19: Ticket approved by the owner: AR0824, load the develop plugin in the owner config; the owner: "AR-D882 yes" (AR-D882)
