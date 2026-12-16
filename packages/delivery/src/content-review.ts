import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import type { Host, Job } from "@arthur/core/plugin";

// The content review of a ticket of Kind `content` (spec/roadmap.md, entry 132): whether a ticket is one, read in the main
// checkout, as the reviewer judges the ticket; and the content section of a reviewer's or worker's prompt on one: the rubric
// delivery ships, then the project's own rules from `<criteriaDir>/content.md`, read exactly as worker-criteria.ts reads
// `review.md` - never through a symlink; missing or empty, the rubric alone. Deliberately not in the reviewer role's criteria
// list, so projects without content work see no missing-criteria warning.

const RUBRIC = new URL("../roles/content-review.md", import.meta.url);

// Whether `ticket` under `root` says `- Kind: content` under its Goal, as the core's ticket-template.ts reads the line; a
// missing or unreadable ticket means not content.
export function contentTicket(root: string, ticket: string): boolean {
	let text: string;
	try {
		text = readFileSync(join(root, ticket), "utf8");
	} catch {
		return false;
	}
	return /^- Kind:(.*)$/m.exec(text.split(/^## Goal$/m)[1]?.split(/^## /m)[0] ?? "")?.[1]?.trim() === "content";
}

// The content section for a job whose ticket is a content ticket; undefined for any other job.
export function contentSection(host: Pick<Host, "collect">, job: Job): { readonly text: string; readonly warnings?: string[] } | undefined {
	if (!(job.tickets ?? []).some((ticket) => contentTicket(job.root, ticket))) return undefined;
	const head = `## The content rubric every piece is judged by (packages/delivery/roles/content-review.md)\n\n${readFileSync(RUBRIC, "utf8").trim()}`;
	const listed = host.collect<readonly { readonly name: string; readonly prompts?: { readonly criteriaDir?: string } }[]>("projects").flat();
	const path = join(listed.find((each) => each.name === job.project)?.prompts?.criteriaDir ?? ".agents/arthur/criteria", "content.md");
	const checkout = job.machine === "local" ? job.worktree : job.root;
	const file = isAbsolute(path) ? path : join(checkout, path);
	const stat = lstatSync(file, { throwIfNoEntry: false });
	if (stat === undefined) return { text: head };
	if (!stat.isFile() || realpathSync(file) !== (isAbsolute(path) ? path : join(realpathSync(checkout), path)))
		return { text: head, warnings: [`${path} is a symlink or not a file; the job goes without the project's content rules`] };
	const body = readFileSync(file, "utf8").trim();
	return { text: body === "" ? head : `${head}\n\n## The project's own content rules (${path})\n\n${body}` };
}
