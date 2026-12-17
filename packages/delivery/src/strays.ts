import { basename } from "node:path";

// Main's first-parent commits in `range` that change code against their first parent (AR0361, AR0441), newest first, short: a file
// outside spec/ and *.md (CHANGELOG.md too; excludes alone start from the whole tree), unless a release commit (AR0807) changes there
// only the "version" string of one or more package.json files and nothing else in them. docs/commands/merge.md.

type Git = (...words: string[]) => { readonly stdout: string };

const CODE = [":(exclude)spec", ":(exclude)*.md"];

export function codeCommits(git: Git, range: string): string[] {
	const listed = git("log", "--first-parent", "--format=%h", range, "--", ...CODE).stdout.trim().split("\n").filter(Boolean);
	return listed.filter((commit) => {
		// Plumbing, so no diff program or textconv runs; a root commit has no first parent: no paths, so code.
		const paths = git("diff-tree", "-r", "-z", "--name-only", "--no-renames", `${commit}^1`, commit, "--", ...CODE).stdout.split("\0").filter(Boolean);
		return paths.length === 0 || !paths.every((path) => basename(path) === "package.json" && bumped(blob(git, `${commit}^1:${path}`), blob(git, `${commit}:${path}`)));
	});
}

// Both parse to objects with a "version" string, the two differ, and the rest is the same, key order included.
function bumped(before: { readonly version?: unknown } | undefined, after: { readonly version?: unknown } | undefined): boolean {
	if (typeof before?.version !== "string" || typeof after?.version !== "string" || before.version === after.version) return false;
	return JSON.stringify({ ...before, version: after.version }) === JSON.stringify(after);
}

// The JSON of a file at `object`, undefined when it is no blob there (added, deleted, a submodule) or does not parse.
function blob(git: Git, object: string): { readonly version?: unknown } | undefined {
	try {
		return JSON.parse(git("cat-file", "blob", object).stdout);
	} catch {
		return undefined;
	}
}
