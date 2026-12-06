import { checkConfig } from "@arthur/core/git-config";

type Git = (...words: string[]) => { readonly status: number | null; readonly stdout: string; readonly stderr: string };

// After a failed check (AR0745): main goes back from the merge commit `made` to `before`, its commit before the merge, and only
// from `made` (compare-and-swap, as merge-recovery.ts moves it), so a commit that landed on the merge while the checks ran stays,
// its files with it. The index and files follow as `git reset --keep` would, the board's uncommitted moves kept, and ORIG_HEAD
// names the merge commit, as after that reset. Returns "" once main is back, else the end of the refusal: why main is as it is.
export function resetMerge(root: string, git: Git, made: string, before: string): string {
	const [was, to] = [made.slice(0, 7), before.slice(0, 7)];
	const refused = (said: string) => `, and main could not be reset to ${to}: ${said.trim().split("\n")[0]}`;
	// The checks ran a while: a job may have written the config since.
	const planted = checkConfig(root).refusal;
	if (planted !== "") return refused(planted);
	const swap = git("update-ref", "HEAD", before, made);
	if (swap.status !== 0) {
		const top = git("rev-parse", "HEAD").stdout.trim().slice(0, 7);
		// Still the merge commit: Git refused for another reason, a lock another git process holds.
		if (top === was) return refused(swap.stderr);
		const undo = `git -C ${root} rebase --autostash --onto ${to} ${was}`;
		return `, and main was not reset to ${to}: it moved from the merge commit ${was} to ${top} while the checks ran and is left as it is, ${top} and its files kept; where ${top} is a commit on top of the merge, ${undo} takes the merge out from under it`;
	}
	const moved = git("read-tree", "-m", "-u", made, before);
	if (moved.status !== 0) {
		// A local change to a file the merge changed: Git moved no file, and main is the merge commit again.
		git("update-ref", "HEAD", made, before);
		return refused(moved.stderr);
	}
	git("update-ref", "ORIG_HEAD", made);
	return "";
}
