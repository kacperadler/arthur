import { checkConfig } from "@arthur/core/git-config";

type Git = (...words: string[]) => { readonly status: number | null; readonly stdout: string; readonly stderr: string };

// After a failed check (AR0745) or a dead merge (AR0763): main's own branch, whatever HEAD is (AR0761), goes back from the merge commit `made` to `before`,
// only from `made`, so a commit made on it since stays; while HEAD is main, its files follow as `git reset --keep`'s. "" once both are back.
export function resetMerge(root: string, git: Git, main: string, made: string, before: string): string {
	const [was, to, ref] = [made.slice(0, 7), before.slice(0, 7), `refs/heads/${main}`];
	const refused = (said: string) => `, and main could not be reset to ${to}: ${said.trim().split("\n")[0]}`;
	// The checks ran a while: a job may have written the config since.
	const planted = checkConfig(root).refusal;
	if (planted !== "") return refused(planted);
	const swap = git("update-ref", ref, before, made);
	if (swap.status !== 0) {
		const top = git("rev-parse", "--verify", "--quiet", ref).stdout.trim().slice(0, 7);
		// Still the merge commit: Git refused for another reason, a lock another git process holds; or no main left to name.
		if (top === was || top === "") return refused(swap.stderr);
		const undo = `git -C ${root} rebase --autostash --onto ${to} ${was} ${main}`;
		return `, and main was not reset to ${to}: it moved from the merge commit ${was} to ${top} while the checks ran and is left as it is, ${top} and its files kept; where ${top} is a commit on top of the merge, ${undo} takes the merge out from under it`;
	}
	if (git("symbolic-ref", "--quiet", "HEAD").stdout.trim() !== ref) return `; main reset to ${to}, branch kept; the checkout is no longer on main: its files and dependencies are left as they are`;
	const moved = git("read-tree", "-m", "-u", made, before);
	if (moved.status !== 0) {
		// A local change to a file the merge changed: Git moved no file, and main is the merge commit again.
		git("update-ref", ref, made, before);
		return refused(moved.stderr);
	}
	git("update-ref", "ORIG_HEAD", made);
	return "";
}
