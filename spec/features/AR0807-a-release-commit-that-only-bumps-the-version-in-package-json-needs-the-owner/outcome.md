# AR0807 - Outcome

- Merged: 2026-12-18, `552de163`
- Branch: arthur/2026-12-17-worker-1a5bd374
- Reviews: review-1.md FAIL, review-2.md PASS
- Cost: worker $7.20, reviews $1.55; review rounds 2

## What went in

- packages/delivery/src/strays.ts: lists main's first-parent commits since the last merge that change code outside `spec/`, `CHANGELOG.md` and `*.md`. It leaves out a release commit whose only changes there are to `package.json` files whose new text is the old with one version string literal swapped, where both parse, both versions are strings that differ, and nothing else in the JSON differs (AR0807).
- packages/delivery/src/merge-command.ts: the stray check calls `codeCommits` from strays.ts; its comment points there
- packages/delivery/test/merge-main.test.ts: a real-Git test where a version-only release commit (plain or as a merge) goes in. A dependency, script, reformat, duplicate key, non-string version, new file, moved key, mode change alone, lock file or code file beside it still refuses.
- packages/delivery/test/strays.test.ts: `codeCommits` on a real repository. From a project in a subfolder only its own code commits count; a key renamed into a second `"version"` is code; a bump after the same literal as a dependency's is not.
- packages/delivery/docs/commands/merge.md: the stray refusal states the release-commit exemption exactly (JSON checks plus the one-literal text swap) and what still counts
- packages/delivery/docs/commands/take-main.md: says a version-only release commit needs no take-main
- test/structure.test.ts: delivery's line budget is 2651, its measured count on the tree merged with main (main had 2610)
- spec/features/AR0807-a-release-commit-that-only-bumps-the-version-in-package-json-needs-the-owner/findings.md: F1, a symlink or mode change beside a version bump passes as no stray code, open

## Checks on main

- `npm ci`: passed.
- `npm run check`: passed.
- `npm test`: 2117/2190 passed.

## Left open

- Deferred (client summary): F1. A version bump passes as no stray code with a package.json made a symlink, or its mode changed
