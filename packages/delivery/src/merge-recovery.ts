import { type SpawnSyncReturns, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { checkConfig } from "@arthur/core/git-config";
import { holds, takeLock } from "@arthur/core/lock";
import type { Host } from "@arthur/core/plugin";
import { resetMerge } from "./merge-reset.ts";
import { lastMerge } from "./take-main.ts";

// A merge of `project` that died half done (AR0629): its `merge.lock` names a process that is gone, and main, the branch `merging`
// records beside its job (AR0763), is still its merge commit of that job, its checks not passed (`last-merge` is not it) and on no
// remote branch. Main goes back to the merge's first parent while the checkout is on it (below), and a dead lock goes with its `merging`,
// as a merge's own end removes both. Returns the job and the cause of its merge's next run; undefined when nothing went back: no lock,
// a live holder, a main of another kind, or one Arthur may not or Git would not move, which the coordinator is told. docs/commands/merge.md, "On its own".
export function recoverMerge(host: Host, project: string): { readonly job: string; readonly hash: string; readonly why: string } | undefined {
	const own = join(host.folder, project);
	if (!existsSync(join(own, "merge.lock"))) return undefined;
	const lock = takeLock(join(own, "merge.lock"));
	if ("heldBy" in lock) return undefined;
	try {
		const [id = "", main = ""] = existsSync(join(own, "merging")) ? readFileSync(join(own, "merging"), "utf8").trim().split("\n") : [];
		const job = host.jobs.list().find((each) => each.id === id);
		const root = host.board.projects().find((each) => each.name === project)?.path;
		if (job === undefined || job.branch === "" || root === undefined) return undefined;
		// No program the checkout's own config may name runs (AR0330, AR0380, AR0384), as in `arthur merge`.
		const { refusal, pins } = checkConfig(root);
		if (refusal !== "") return undefined;
		const git = (...words: string[]) => spawnSync("git", ["--no-replace-objects", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", ...pins, "-C", root, ...words], { encoding: "utf8" });
		// Without a recorded main, as a merge before AR0763 left it, the merge commit is looked for where HEAD is, as it then was.
		const [hash = "", parent = "", second, more] = git("rev-list", "--parents", "-n", "1", main === "" ? "HEAD" : `refs/heads/${main}`).stdout.trim().split(" ");
		if (more !== undefined || second !== git("rev-parse", "--verify", "--quiet", `${job.branch}^{commit}`).stdout.trim()) return undefined;
		if (lastMerge(host, project, git)?.hash === hash || git("for-each-ref", "--contains", hash, "refs/remotes").stdout.trim() !== "") return undefined;
		const why = `The merge of ${job.id} on ${project} died half done, its process gone`;
		const [was, to, head] = [hash.slice(0, 7), parent.slice(0, 7), git("symbolic-ref", "--quiet", "--short", "HEAD").stdout.trim() || "a detached HEAD"];
		const tell = (text: string) => void host.events.emit("coordinator-message", { text: `${why}${text}`, project });
		// A branch the owner switched to since is his: no branch or file moves, and no merge runs into it.
		const [left, redo] = [`: its merge commit ${was} of ${job.branch} is left as it is and no merge runs again`, `then arthur merge --auto ${job.id}`];
		if (main === "") return tell(`${left}, as it recorded no main branch; the checkout is on ${head}: where that is main, reset it to ${to} in ${root}, ${redo}`);
		if (head !== main) return tell(`${left} on ${main}, as the checkout is on ${head}, not ${main}; check out ${main} in ${root}, reset it to ${to}, ${redo}`);
		// Main moves only from the merge commit read above, its files as `git reset --keep`'s, the board's moves kept (merge-reset.ts).
		const tree: { ran?: SpawnSyncReturns<string> } = {};
		const kept = resetMerge(root, (...words) => (words[0] === "read-tree" ? (tree.ran = git(...words)) : git(...words)), main, hash, parent);
		const said = tree.ran?.status === 0 ? "" : (tree.ran?.stderr.trim() || tree.ran?.stdout.trim() || "").split("\n").at(-1);
		if (said) return tell(`: main still holds its merge commit ${was}, as git read-tree -m -u ${was} ${to} refused: ${said}; reset main to ${to} in ${root}, ${redo}`);
		if (kept !== "") return tell(`${kept}; its merge does not run again on its own: arthur merge --auto ${job.id}`);
		return { job: job.id, hash, why: `${why}: main went back from its merge commit ${was} to ${to}, the board kept.` };
	} finally {
		rmSync(join(own, "merging"), { force: true });
		lock.release();
	}
}

// The merges in a run now, which hold session's restart (AR0691): each project whose `merge.lock` names a live process, with the
// job its `merging` names on its first line, "" before the merge wrote it. A lock its process left holds nothing; the next merge or `arthur run` takes it over.
export function merging(host: Host): { readonly project: string; readonly job: string }[] {
	return host.board.projects().flatMap(({ name: project }) => {
		const read = (file: string) => {
			// A file gone between two looks, as at a merge's end, names no merge.
			try {
				return readFileSync(join(host.folder, project, file), "utf8").trim();
			} catch {
				return "";
			}
		};
		const pid = Number(read("merge.lock").split(" ")[0]);
		// A lock naming this process is one it holds only by core's own count: an earlier process of its pid may have left it.
		return (pid === process.pid ? holds(join(host.folder, project, "merge.lock")) : alive(pid)) ? [{ project, job: read("merging").split("\n")[0] ?? "" }] : [];
	});
}

// Whether `pid` still runs: a signal 0 it may not receive (EPERM) still names a process; 0, a spawn that failed, names none.
export function alive(pid: number): boolean {
	try {
		return pid > 0 && process.kill(pid, 0);
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}
