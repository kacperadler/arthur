import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { checkConfig } from "@arthur/core/git-config";

// The Git side of `ticket_from_branch` (hand-over.ts): the commit a T3 Code thread's branch stands at, and the ref that keeps it
// for its ticket's worker. Nothing here writes the thread's worktree or its branch. docs/commands/mcp.md, "ticket_from_branch".

// No hook or fsmonitor the repository's shared config names runs, and no index is refreshed: the worktree asked is a thread's.
// Replacements (refs/replace) are off from `checkConfig` on, before any commit is read.
const GIT = ["--no-optional-locks", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false"];
// Every worktree of the repository sees it; the ticket's id ends it.
const KEPT = "refs/arthur/handover/";
// The most uncommitted files a refusal names.
const NAMED = 10;

// The output of one `git` call in `at`; an exit code above `most` throws.
function git(at: string, args: readonly string[], most = 0): string {
	const run = spawnSync("git", [...GIT, "-C", at, ...args], { encoding: "utf8" });
	if (run.status === null || run.status > most) throw new Error(`git ${args[0]} in ${at}: ${run.error?.message ?? run.stderr.trim()}`);
	return run.stdout;
}

// The commit `branch` stands at in the repository of `root`, a project's checkout, whose HEAD a worker starts from. Refused: a
// name that is none of T3 Code's, an unknown branch, uncommitted changes in its worktree, and one with nothing to bring.
export function branchTip(root: string, branch: string): string {
	const refuse = (why: string) => new Error(`ticket_from_branch: branch: ${why}`);
	// Of these signs alone, as the ticket shows the name to the owner.
	if (!/^t3\/[\w./-]+$/.test(branch)) throw refuse(`expected a branch T3 Code made, t3/ and then letters, digits, ".", "_", "/" or "-", got ${JSON.stringify(branch)}`);
	const ref = `refs/heads/${branch}`;
	const listed = git(root, ["for-each-ref", "--format=%(refname)%00%(objectname)%00%(worktreepath)", ref]).split("\n").map((line) => line.split("\0"));
	// Git also lists the branches below the name, `t3/a/b` for `t3/a`.
	const [, tip, worktree = ""] = listed.find(([name]) => name === ref) ?? [];
	if (tip === undefined) throw refuse(`no branch ${branch} in ${root}`);
	// A worktree whose folder was deleted has no changes.
	const at = existsSync(worktree) ? worktree : root;
	const { refusal } = checkConfig(at);
	if (refusal !== "") throw refuse(refusal);
	if (at === worktree) {
		const files = git(at, ["status", "-z", "--no-renames", "--untracked-files=all"]).split("\0").filter(Boolean).map((line) => line.slice(3));
		const more = files.length > NAMED ? ` and ${files.length - NAMED} more` : "";
		if (files.length > 0) throw refuse(`uncommitted changes in ${worktree}: ${files.slice(0, NAMED).join(", ")}${more}; commit them first`);
	}
	const [head = "", tree] = git(root, ["rev-parse", "HEAD^{commit}", "HEAD^{tree}"]).split("\n");
	// What the squash would make: HEAD's own tree, and no conflict listed after it, is a branch that is merged, squashed in before or empty.
	if (git(at, ["merge-tree", "--write-tree", "--no-messages", head, tip], 1).trim() === tree) throw refuse(`${branch} has nothing ahead of what ${root} has checked out; commit the work on it first`);
	return tip;
}

// Keeps `tip` for the ticket `id`, whatever becomes of its branch.
export const keepTip = (root: string, id: string, tip: string): string => git(root, ["update-ref", `${KEPT}${id}`, tip]);

// The tickets a commit is kept for in the repository of `root`, every project's that shares it.
export const keptFor = (root: string): string[] => git(root, ["for-each-ref", "--format=%(refname)", KEPT]).split("\n").filter(Boolean).map((ref) => ref.slice(KEPT.length));

// No error when it is gone: `arthur run` and the command that closed the ticket both let go of it.
export const letGo = (root: string, id: string): string => git(root, ["update-ref", "-d", `${KEPT}${id}`]);
