import { basename, matchesGlob } from "node:path";
import type { Host, JobRecord } from "@arthur/core/plugin";
import type { DeliveryPiece } from "./auto-merge.ts";
import { type Review, reviewsOf } from "./review-records.ts";

// Whether the review after a FAIL is a short check of its fix alone or a full round (AR0910): the reviewer's `Recheck: fix`, then the
// fix's diff, which may hold only added test lines, `*.md` files and whole `//` lines. `arthur review`, the hand-back and the spawn
// check ask it through `reviewTask` (review-command.ts). docs/commands/review.md, "A short check".

type Git = (...words: string[]) => string;
type Entry = { readonly name: string; readonly pieces?: { readonly delivery?: DeliveryPiece } };

// What the worker's instruction adds to its first line after a `Recheck: fix`; checks-extension.ts reads the commit back from there with FIX_SINCE.
export const fixNote = (from: string) =>
	`On npm run mutate this note decides, not the words before it. The review finds the code right: while your fix since ${from} only adds lines to tests, or changes *.md files or whole // lines, npm run mutate need not run again, and the next review checks that fix alone. A merge, a deleted file, a changed or removed line of an existing test, a change to AGENTS.md, CLAUDE.md, a published page or a file on the always-review list, or any other change needs every script on the tip and gets a full review.`;
export const FIX_SINCE = /^.*: while your fix since (\w+) only adds lines to tests/;

// Why the fix from `from` to `to` needs a full round, naming the first file that says so, or undefined; `rule` says why a path may not
// change in a short check. Plumbing (`diff-tree`), so no diff option of the repository's config hides or colours a line.
export function fullRound(git: Git, from: string, to: string, rule: (path: string) => string | undefined = () => undefined): string | undefined {
	if (git("merge-base", from, to) !== from) return "is not built on it";
	const merges = git("rev-list", "--merges", `${from}..${to}`);
	if (merges !== "") return `holds the merge commit ${merges.slice(0, 7)}`;
	const rows = git("diff-tree", "-r", "-z", "--raw", "--no-renames", "--ignore-submodules=none", from, to).split("\0");
	for (let at = 1; at < rows.length; at += 2) {
		const [[before = "", after = "", , , status] = [], path = ""] = [rows[at - 1]?.slice(1).split(" "), rows[at]];
		const name = JSON.stringify(path);
		if (status === "D") return `deletes ${name}`;
		// A symlink, a submodule or a changed mode is no line of text.
		if (!after.startsWith("100") || (status !== "A" && before !== after)) return `changes the type or mode of ${name}`;
		const held = /^(?:agents|claude)\.md$/i.test(basename(path)) ? "which instructs agents" : rule(path);
		if (held !== undefined) return `changes ${name}, ${held}`;
		const isTest = /(?:^|\/)test\//.test(path);
		if (path.endsWith(".md") && !isTest) continue;
		const patch = git("diff-tree", "-r", "-p", "--text", "--no-ext-diff", "--no-textconv", "--no-renames", from, to, "--", `:(literal)${path}`);
		const lines = patch.slice(patch.indexOf("\n@@")).split("\n").filter((line) => /^[+-]/.test(line));
		if (isTest && lines.some((line) => line.startsWith("-"))) return `changes or removes a line of ${name}, an existing test file`;
		// `.` stops at every line end JavaScript knows, so code after a lone \r, U+2028 or U+2029 is no comment; a file that shows
		// no line (an empty one, a name that is not UTF-8) is not judged here.
		if (lines.length === 0 || (!isTest && !lines.every((line) => /^.\s*\/\/.*\r?$/.test(line)))) return `changes ${name} beyond whole // lines`;
	}
}

// What the next review of `job`'s tip is: `follows`, the FAIL whose fix a short check judges, or `why` its `Recheck: fix` gets a full
// round; neither after a PASS, a `Recheck: full` or no review.
export function shortCheck(host: Host, job: JobRecord, { git, commit }: { readonly git: Git; readonly commit: string }): { readonly follows?: Review; readonly why?: string } {
	const last = reviewsOf(host, job.branch).findLast(([, verdict]) => verdict === "PASS" || verdict === "FAIL")?.[0];
	if (last?.recheck !== "fix") return {};
	const published = host.collect<readonly Entry[]>("projects")[0]?.find((each) => each.name === job.project)?.pieces?.delivery?.published ?? [];
	const why = fullRound(git, last.commit, commit, (path) => {
		if (host.collect<readonly string[]>("delivery.alwaysReview", { project: job.project, paths: [path] }).flat().length > 0) return "on the always-review list";
		return published.some((glob) => matchesGlob(path, glob)) ? "a published page" : undefined;
	});
	if (why === undefined) return { follows: last };
	return { why: `Review ${last.id} says \`Recheck: fix\`, but the fix since ${last.commit.slice(0, 7)}, the commit it reviewed, ${why}: this is a full round.` };
}
