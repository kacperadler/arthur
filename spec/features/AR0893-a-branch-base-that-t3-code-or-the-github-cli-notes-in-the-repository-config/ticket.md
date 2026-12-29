# AR0893 - A branch base that T3 Code or the GitHub CLI notes in the repository config stops every merge, commit and new job

```json
{
  "id": "AR0893",
  "title": "A branch base that T3 Code or the GitHub CLI notes in the repository config stops every merge, commit and new job",
  "date": "2026-12-29"
}
```

## Description

T3 Code and the GitHub CLI note in the repository's own Git config which branch a new branch started from. Arthur's config check does not know these keys, so it refuses every merge and new job of the repository until they are gone. The check lets these keys through; they name a branch and run no program.

## Goal

The owner works on Arthur's repository in T3 Code and Arthur keeps working beside it.

Evidence, 2026-12-29: at 20:39 T3 Code started two threads in worktrees of its own and wrote `t3-merge-base`, `t3-merge-base-ref` and `gh-merge-base` under `branch.<name>` in `.git/config`. At 20:40 `arthur merge --auto` of AR0888, reviewed PASS, was refused, `<repository>/.git/config sets branch.<name>.t3-merge-base, which a job can write and which may name a program Arthur's git would run`, and `arthur review` of AR0832 with `no worktree: ...` for the same key. `packages/core/src/git-config.ts:15` lets only `remote`, `pushremote`, `merge`, `rebase` and `description` of a branch through. Git itself reads none of the three keys.

- Kind: fix

## Done means

- `checkConfig` lets `branch.<name>.t3-merge-base`, `branch.<name>.t3-merge-base-ref`, `branch.<name>.gh-merge-base`, `branch.<name>.t3-pull-request` and `branch.<name>.t3TanstackSourcePull` through, and a test with a repository that sets them fails before the change and passes after it. T3 Code writes the last two: the address of the pull request a thread checked out (`checkedOutPullRequestKey` in its `GitManager.ts`), and the repository and number of a pull request it checked out itself (seen in the installed 0.1.18). Git reads neither, and lists the last one in lower case, `t3tanstacksourcepull`.
- Any other unknown key of a branch is still refused, and a test proves it. No pattern such as `.*-merge-base` lets through a key nobody looked at.
- The list of allowed keys in `docs/deploy.md`, "Threat model", names the five.
- `npm run check`, `npm test` and `npm run mutate` pass.

## Scope

In:
- `packages/core/src/git-config.ts`: the branch line of `ALLOWED`, and its comment. The core is at its line budget once AR0830 merges, so the change adds no counted line.
- `packages/core/test/git-config.test.ts`.
- `docs/deploy.md`: the allowed keys.

Out:
- How a refusal is told or tried again.
- The keys of other tools.

## Decisions

- 2026-12-29: Source: seen by the coordinator on the refused merge of AR0888
- 2026-12-29: The branch notes of T3 Code move from the Git settings of the Arthur repository to the owner own ~/.gitconfig; the owner: "AR-D978 1, AR-D979 yes" (AR-D978)
- 2026-12-29: Ticket approved by the owner: AR0893, Arthur accepts the three branch notes of T3 Code and the GitHub CLI, budget $9.69; the owner: "AR-D978 1, AR-D979 yes" (AR-D979)
- 2026-12-29: The branch notes of T3 Code and the GitHub CLI move to the owner own ~/.gitconfig, now and each time until AR0893 is live; the owner: "AR-D980 1" (AR-D980)
- 2026-12-29: Review AR0893 now, past the pending restart, with --ignore-restart; the owner: "AR-D981 1" (AR-D981)
- 2026-12-29: AR0893 also lets branch.<name>.t3-pull-request through, with a test; the owner: "Please allow that key too, with a test." (AR-D982)
- 2026-12-29: AR0893 also accepts [redacted]; its worker and its next review start before the restart, with --ignore-restart; the owner: "AR-D983 1, AR-D984 yes, merge it" (AR-D983)
