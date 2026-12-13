import { call, field, type Instance, PERMISSIONS, text } from "./graph-api.ts";
import { instagramUser, type MetaPiece, type Project, publishingLimit, readPage } from "./meta-page.ts";
import { expiry, missing, tokenHealth } from "./meta-token.ts";

// `arthur meta status|posts|scheduled` (spec/roadmap.md, entry 122): a project's Facebook Page and the Instagram
// account linked to it, read only: docs/commands/meta.md. The coordinator runs it for any project, a project's own
// agent (`agent:<p>`, a role agent `agent:<p>/<name>` too) only for its own; inside a job the command is refused by
// the CLI before it acts, and a job's process never reads the token. Every refusal of the call's words comes before
// the first request, so a refused call asks Meta nothing. Meta's `paging` is never read, so no `paging.next` URL,
// which may hold the token, is printed or followed; every printed line writes the token `[token]` besides.

export const USAGE = "usage: arthur meta status|posts [--network facebook|instagram] [--limit <n>]|scheduled, each [--project <name>]";

// How many posts `posts` shows without `--limit`, the newest first, and the most it takes: the Page feed's own cap.
const [SHOWN, MOST] = [10, 100];

// Writes its output; a refusal throws one line, wrong usage is exit code 2.
export async function metaCommand(servers: readonly Instance[], projects: readonly Project[], actors: () => readonly unknown[], args: readonly string[], name: string | undefined): Promise<number> {
	const [verb, ...rest] = args;
	const flags = new Map<string, string>();
	for (let index = 0; index < rest.length; index += 2) {
		const [flag, value] = [rest[index] ?? "", rest[index + 1]];
		if (verb !== "posts" || !["--network", "--limit"].includes(flag) || flags.has(flag) || value === undefined || value.startsWith("-")) return usage();
		flags.set(flag, value);
	}
	const network = flags.get("--network");
	const limit = Number(flags.get("--limit") ?? SHOWN);
	if (verb === undefined || !["status", "posts", "scheduled"].includes(verb)) return usage();
	if ((network !== undefined && network !== "facebook" && network !== "instagram") || !Number.isInteger(limit) || limit < 1 || limit > MOST) return usage();
	const target = name ?? projects[0]?.name ?? "";
	// Who runs it: the coordinator (or the owner's own shell) for any project, an agent only for its own.
	const agent = /^agent:([^/]+)/.exec(String(field(actors().find((each) => field(each, "actor") !== undefined), "actor") ?? ""));
	if (agent !== null && agent[1] !== target) throw new Error(`the agent of project ${agent[1]} may not read ${target}: a project's agent reads its own project alone`);
	const piece = projects.find((project) => project.name === target)?.piece;
	if (piece === undefined) throw new Error(`project ${target} has no marketingMeta.project({ page, instagram? }) in its file: add it to projects/${target}/project.config.ts`);
	const instance = servers.find((each) => each.name === piece.instance);
	if (instance === undefined) throw new Error(`project ${target} names the instance ${piece.instance ?? "(unnamed)"}, which marketing-meta does not have`);
	// A printed line never holds a token, whatever Meta's text held: the instance's, and the Page's own `access_token`
	// once a read of the Page carried it.
	const hide = [instance.token];
	const print = (line: string) => console.log(hide.reduce((kept, secret) => (secret === "" ? kept : kept.replaceAll(secret, "[token]")), line));
	if (verb === "status") for (const line of await status(instance, piece, target, hide)) print(line);
	if (verb === "posts") for (const line of await posts(instance, piece, target, network, limit, hide)) print(line);
	if (verb === "scheduled") for (const line of await scheduled(instance, piece, target)) print(line);
	return 0;
}

function usage(): number {
	console.error(USAGE);
	return 2;
}

// The token's health, the Page's name, the Instagram username and the posts it may still publish today.
async function status(instance: Instance, piece: MetaPiece, project: string, hide: string[]): Promise<string[]> {
	const health = await tokenHealth(instance);
	const lacks = missing(health.scopes);
	const lines = [
		`instance ${instance.label}: token ${health.valid ? "valid" : "invalid (is_valid false)"}, expires ${expiry(health.expiresAt)}, permissions ${lacks.length === 0 ? `all ${PERMISSIONS.length}` : `missing ${lacks.join(", ")}`}`,
	];
	const page = await readPage(instance, piece, project);
	hide.push(page.token);
	lines.push(`page: ${page.name} (${piece.page})`);
	if (piece.instagram === undefined) return [...lines, "instagram: none in the project's piece; the Facebook Page alone"];
	const user = await instagramUser(instance, piece.instagram, project);
	const { used, total } = await publishingLimit(instance, piece.instagram, project);
	const left = used === undefined || total === undefined ? "unknown" : `${Math.max(0, total - used)} of ${total}`;
	return [...lines, `instagram: @${user} (${piece.instagram}), posts left today: ${left}`];
}

// One published post as a line: network, id, time, link, first line of its text; the sort key is its time.
type Line = { readonly at: number; readonly line: string };
function line(network: string, item: unknown, time: string, link: string, caption: string): Line {
	const first = firstLine(field(item, caption));
	const when = text(field(item, time));
	return { at: Date.parse(when) || 0, line: `${network} ${text(field(item, "id"))} ${when} ${text(field(item, link))}${first === "" ? "" : ` ${first}`}` };
}

function firstLine(value: unknown): string {
	return typeof value === "string" ? text(value.split("\n")[0] ?? "") : "";
}

function items(answer: unknown): readonly unknown[] {
	return Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : [];
}

// The latest published posts of the networks `--network` keeps, together, the newest first
// (https://developers.facebook.com/docs/graph-api/reference/page/published_posts/,
// https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media).
async function posts(instance: Instance, piece: MetaPiece, project: string, network: string | undefined, limit: number, hide: string[]): Promise<string[]> {
	if (network === "instagram" && piece.instagram === undefined) throw new Error(`project ${project} names no instagram in its marketingMeta.project(...); its Facebook Page alone`);
	const all: Line[] = [];
	if (network !== "instagram") {
		const answer = await call(instance, `${piece.page}/published_posts`, { fields: "id,created_time,message,permalink_url", limit: String(limit) }, `the posts of ${project}`, "pages_read_engagement");
		all.push(...items(answer).map((item) => line("facebook", item, "created_time", "permalink_url", "message")));
	}
	if (network !== "facebook" && piece.instagram !== undefined) {
		// The read of the Page that checks the linked account, before anything of Instagram is asked.
		hide.push((await readPage(instance, piece, project)).token);
		const answer = await call(instance, `${piece.instagram}/media`, { fields: "id,caption,timestamp,permalink", limit: String(limit) }, `the Instagram posts of ${project}`, "instagram_basic");
		all.push(...items(answer).map((item) => line("instagram", item, "timestamp", "permalink", "caption")));
	}
	const newest = all.toSorted((a, b) => b.at - a.at).slice(0, limit);
	return newest.length === 0 ? ["no posts"] : newest.map((each) => each.line);
}

// Facebook's scheduled posts, from the Page's own edge; the Instagram slots Arthur keeps join once roadmap 124 saves them
// (https://developers.facebook.com/docs/graph-api/reference/page/scheduled_posts/).
async function scheduled(instance: Instance, piece: MetaPiece, project: string): Promise<string[]> {
	const answer = await call(instance, `${piece.page}/scheduled_posts`, { fields: "id,message,scheduled_publish_time" }, `the scheduled posts of ${project}`, "pages_read_engagement");
	const lines = items(answer).map((item) => {
		const at = field(item, "scheduled_publish_time");
		const when = typeof at === "number" ? new Date(at * 1000).toISOString() : "unknown";
		const first = firstLine(field(item, "message"));
		return `facebook ${text(field(item, "id"))} ${when}${first === "" ? "" : ` ${first}`}`;
	});
	return lines.length === 0 ? ["no scheduled posts"] : lines;
}
