import { basename } from "node:path";

// Main's first-parent commits in `range` that change code against their first parent (AR0361, AR0441), newest first, short: a file
// outside spec/, CHANGELOG.md and *.md, unless a release commit (AR0807) changes there only the "version" string of one or more
// package.json files and nothing else in them. docs/commands/merge.md.

type Git = (...words: string[]) => { readonly stdout: string };

const CODE = [".", ":(exclude)spec", ":(exclude)CHANGELOG.md", ":(exclude)*.md"];

export function codeCommits(git: Git, range: string): string[] {
	const listed = git("log", "--first-parent", "--format=%h", range, "--", ...CODE).stdout.trim().split("\n").filter(Boolean);
	return listed.filter((commit) => {
		// Plumbing, so no diff program or textconv runs; a root commit has no first parent: no paths, so code.
		const paths = git("diff-tree", "-r", "-z", "--name-only", "--no-renames", `${commit}^1`, commit, "--", ...CODE).stdout.split("\0").filter(Boolean);
		return paths.length === 0 || !paths.every((path) => basename(path) === "package.json" && bumped(git("cat-file", "blob", `${commit}^1:${path}`).stdout, git("cat-file", "blob", `${commit}:${path}`).stdout));
	});
}

// Both texts parse to objects with a "version" string, the two differ, the rest is the same, key order included, and the new
// text is the old with one literal of the old version replaced by the new: what JSON.parse drops (formatting, a duplicate key) is text too.
function bumped(before: string, after: string): boolean {
	const [old, next] = [parse(before), parse(after)];
	if (typeof old?.version !== "string" || typeof next?.version !== "string" || old.version === next.version) return false;
	if (JSON.stringify({ ...old, version: next.version }) !== JSON.stringify(next)) return false;
	const [was, is] = [JSON.stringify(old.version), JSON.stringify(next.version)];
	// Two literals of one string never overlap: each ends in its own closing quote.
	let at = before.indexOf(was);
	while (at !== -1 && `${before.slice(0, at)}${is}${before.slice(at + was.length)}` !== after) at = before.indexOf(was, at + was.length);
	return at !== -1;
}

// Undefined for a text that is no JSON, as `cat-file` prints none for a file added, deleted or no blob (a submodule).
function parse(text: string): { readonly version?: unknown } | undefined {
	try {
		return JSON.parse(text);
	} catch {
		return undefined;
	}
}
