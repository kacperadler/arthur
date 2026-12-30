import type { Host } from "@arthur/core/plugin";
import { addAd } from "./ads-add.ts";
import { changeCommand } from "./ads-changes.ts";
import { campaignCommand } from "./ads-commands.ts";
import { adsReport } from "./ads-report.ts";
import { statsOfAds } from "./ads-stats.ts";
import { draftCommand } from "./draft-command.ts";
import { type Draft, numbers, readDraft } from "./drafts.ts";
import { call, field, type Instance, mask, PERMISSIONS, text } from "./graph-api.ts";
import { adsStatus, targeting } from "./meta-ads.ts";
import { deleteCommand } from "./meta-delete.ts";
import { instagramUser, type MetaPiece, type Project, publishingLimit, readPage, type Served } from "./meta-page.ts";
import { statsCommand } from "./meta-stats.ts";
import { expiry, missing, tokenHealth } from "./meta-token.ts";
import { BARE, SPEC, USAGE } from "./meta-usage.ts";
import { writeCommand } from "./meta-writes.ts";

// `arthur meta` (spec/roadmap.md, entries 122 to 129 and 133): the reads (status, posts, scheduled, stats, ads status, ads targeting), the drafts, the
// campaigns (ads create, show, discard, start, add, pause, resume, budget, end, each ad's stats and the report) and
// the writes to Facebook and Instagram, each only on the owner's
// recorded decision: docs/commands/meta.md. A project's own agent (`agent:<p>`, a role agent `agent:<p>/<name>` too) runs it only for its own project; the
// coordinator only for a project without its own agent (AR0780); the owner's shell for any; inside a job the CLI refuses it before it acts, and a job's
// process never reads the token. Every refusal of the call's words comes before the first request. No `paging.next` URL, which may hold the token, is
// printed or followed: only a campaign's read-back pages, by the `after` cursor on the configured server; every printed line writes each token `[token]`.
// The verbs' words and the usage lines are meta-usage.ts's.

// How many posts `posts` shows without `--limit` and at most (the Page feed's cap); the last days `ads stats` shows, and at most.
const [SHOWN, MOST, DAYS, MOST_DAYS] = [10, 100, 7, 90];

// Writes its output; a refusal throws one line, wrong usage is exit code 2.
export async function metaCommand(host: Host, servers: readonly Instance[], projects: readonly Project[], actors: () => readonly unknown[], args: readonly string[], name: string | undefined): Promise<number> {
	const [first = "", ...given] = args;
	const verb = first === "draft" || first === "ads" ? `${first} ${given[0] ?? ""}` : first;
	const rest = first === "draft" || first === "ads" ? given.slice(1) : given;
	const spec = SPEC[verb];
	if (spec === undefined) return usage();
	const flags = new Map<string, string>();
	const words: string[] = [];
	for (let index = 0; index < rest.length; index++) {
		const flag = rest[index] ?? "";
		if (!flag.startsWith("--")) {
			words.push(flag);
			continue;
		}
		const value = BARE.includes(flag) ? "" : rest[++index];
		if (!spec.flags.includes(flag) || flags.has(flag) || value === undefined || value.startsWith("-")) return usage();
		flags.set(flag, value);
	}
	if (words.length < spec.words || words.length > (spec.most ?? spec.words) || (spec.need ?? []).some((flag) => !flags.has(flag))) return usage();
	if (verb === "draft new" && !flags.has("--kind") && !flags.has("--text-file")) return usage();
	if (verb === "ads targeting" && words[0] !== "interest" && words[0] !== "place") return usage();
	const network = flags.get("--network");
	const limit = Number(flags.get("--limit") ?? SHOWN);
	if ((network !== undefined && network !== "facebook" && network !== "instagram") || !Number.isInteger(limit) || limit < 1 || limit > MOST) return usage();
	const days = Number(flags.get("--days") ?? DAYS);
	if (!Number.isInteger(days) || days < 1 || days > MOST_DAYS) return usage();
	const target = name ?? projects[0]?.name ?? "";
	// Who runs it (AR0780): an agent only for its own; the coordinator only for a project with no agent in `orchestration.sessions`; the owner's shell for any.
	const actor = String(field(actors().find((each) => field(each, "actor") !== undefined), "actor") ?? ""), agent = /^agent:([^/]+)/.exec(actor);
	if (agent !== null && agent[1] !== target) throw new Error(`the agent of project ${agent[1]} may not act on ${target}: a project's agent acts on its own project alone`);
	if (agent === null && actor !== "" && host.collect("orchestration.sessions").flat().some((session) => field(session, "project") === target))
		throw new Error(`project ${target} has its own agent; only agent:${target} runs arthur meta for it`);
	const { piece, instance } = servedOf(servers, projects, target);
	// A printed line never holds a token, whatever Meta's text held: the instance's, and the Page's own `access_token`
	// once a read of the Page carried it (`instance.hide`).
	const print = (line: string) => console.log(mask(instance.hide, line));
	if (verb === "status") for (const line of await status(instance, piece, target)) print(line);
	if (verb === "posts") for (const line of await posts(instance, piece, target, network, limit)) print(line);
	if (verb === "scheduled") for (const line of await scheduled(host.folder, instance, piece, target)) print(line);
	if (verb === "stats") for (const line of await statsCommand(instance, piece, target, network, limit)) print(line);
	if (verb === "ads status") for (const line of await adsStatus(host.folder, instance, piece, target)) print(line);
	if (verb === "ads targeting") for (const line of await targeting(instance, piece, target, words[0] ?? "", words.slice(1).join(" "))) print(line);
	const checkout = projects.find((project) => project.name === target)?.path ?? "";
	if (verb === "ads stats") for (const line of await statsOfAds(host, instance, piece, target, checkout, words[0], days)) print(line);
	if (verb === "ads report") for (const line of await adsReport(host, { name: target, instance, piece }, checkout, words[0])) print(line);
	if (verb === "drafts" || verb.startsWith("draft ")) for (const line of await draftCommand(host.folder, piece, target, verb, words, flags)) print(line);
	if (["publish", "schedule", "unschedule", "delete"].includes(verb)) {
		const { code, lines } = await (verb === "delete" ? deleteCommand(host, instance, piece, target, words, flags) : writeCommand(host, instance, piece, target, verb, words, flags));
		for (const line of lines) print(line);
		return code;
	}
	const changes = ["ads pause", "ads resume", "ads budget", "ads end"];
	if (["ads create", "ads show", "ads discard", "ads start", "ads add", ...changes].includes(verb)) {
		const { code, lines } = await (verb === "ads add"
			? addAd(host, instance, piece, target, words, flags)
			: changes.includes(verb)
				? changeCommand(host, instance, piece, target, verb, words, flags)
				: campaignCommand(host, instance, piece, target, checkout, verb, words, flags));
		for (const line of lines) print(line);
		return code;
	}
	return 0;
}

function usage(): number {
	console.error(USAGE);
	return 2;
}

// The token's health, the Page's name, the Instagram username and the posts it may still publish today.
async function status(instance: Instance, piece: MetaPiece, project: string): Promise<string[]> {
	const health = await tokenHealth(instance);
	const lacks = missing(health.scopes);
	const lines = [
		`instance ${instance.label}: token ${health.valid ? "valid" : "invalid (is_valid false)"}, expires ${expiry(health.expiresAt)}, permissions ${lacks.length === 0 ? `all ${PERMISSIONS.length}` : `missing ${lacks.join(", ")}`}`,
	];
	const page = await readPage(instance, piece, project);
	lines.push(`page: ${page.name} (${piece.page})`);
	if (piece.instagram === undefined) return [...lines, "instagram: none in the project's piece; the Facebook Page alone"];
	const user = await instagramUser(instance, piece.instagram, project);
	const { used, total } = await publishingLimit(instance, piece.instagram, project);
	const left = used === undefined || total === undefined ? "unknown" : `${Math.max(0, total - used)} of ${total}`;
	return [...lines, `instagram: @${user} (${piece.instagram}), posts left today: ${left}`];
}

// The project's piece and its instance, or one line saying which is missing.
export function servedOf(servers: readonly Instance[], projects: readonly Project[], name: string): Served {
	const piece: MetaPiece | undefined = projects.find((project) => project.name === name)?.piece;
	if (piece === undefined) throw new Error(`project ${name} has no marketingMeta.project({ page, instagram? }) in its file: add it to projects/${name}/project.config.ts`);
	const instance = servers.find((each) => each.name === piece.instance);
	if (instance === undefined) throw new Error(`project ${name} names the instance ${piece.instance ?? "(unnamed)"}, which marketing-meta does not have`);
	return { name, instance, piece };
}

// One published post as a line: network, id, time, link, first line of its text; the sort key is its time.
type Line = { readonly at: number; readonly line: string };
function line(hide: readonly string[], network: string, item: unknown, time: string, link: string, caption: string): Line {
	const first = firstLine(hide, field(item, caption));
	const when = text(field(item, time));
	return { at: Date.parse(when) || 0, line: `${network} ${text(field(item, "id"))} ${when} ${text(field(item, link))}${first === "" ? "" : ` ${first}`}` };
}

// Masked before the cut at the line's end, which would otherwise leave a token's first part.
function firstLine(hide: readonly string[], value: unknown): string {
	return typeof value === "string" ? text(mask(hide, value).split("\n")[0] ?? "") : "";
}

function items(answer: unknown): readonly unknown[] {
	return Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : [];
}

// The latest published posts of the networks `--network` keeps, together, the newest first
// (https://developers.facebook.com/docs/graph-api/reference/page/published_posts/,
// https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media).
async function posts(instance: Instance, piece: MetaPiece, project: string, network: string | undefined, limit: number): Promise<string[]> {
	if (network === "instagram" && piece.instagram === undefined) throw new Error(`project ${project} names no instagram in its marketingMeta.project(...); its Facebook Page alone`);
	const all: Line[] = [];
	if (network !== "instagram") {
		const answer = await call(instance, `${piece.page}/published_posts`, { fields: "id,created_time,message,permalink_url", limit: String(limit) }, `the posts of ${project}`, "pages_read_engagement");
		all.push(...items(answer).map((item) => line(instance.hide, "facebook", item, "created_time", "permalink_url", "message")));
	}
	if (network !== "facebook" && piece.instagram !== undefined) {
		// The read of the Page that checks the linked account, before anything of Instagram is asked.
		await readPage(instance, piece, project);
		const answer = await call(instance, `${piece.instagram}/media`, { fields: "id,caption,timestamp,permalink", limit: String(limit) }, `the Instagram posts of ${project}`, "instagram_basic");
		all.push(...items(answer).map((item) => line(instance.hide, "instagram", item, "timestamp", "permalink", "caption")));
	}
	const newest = all.toSorted((a, b) => b.at - a.at).slice(0, limit);
	return newest.length === 0 ? ["no posts"] : newest.map((each) => each.line);
}

// Facebook's scheduled posts, from the Page's own edge (https://developers.facebook.com/docs/graph-api/reference/page/scheduled_posts/),
// then the Instagram slots Arthur keeps in the drafts (entry 124), `instagram <project>/<n> <time>`; a broken draft is skipped.
async function scheduled(folder: string, instance: Instance, piece: MetaPiece, project: string): Promise<string[]> {
	const answer = await call(instance, `${piece.page}/scheduled_posts`, { fields: "id,message,scheduled_publish_time" }, `the scheduled posts of ${project}`, "pages_read_engagement");
	const lines = items(answer).map((item) => {
		const at = field(item, "scheduled_publish_time");
		const when = typeof at === "number" ? new Date(at * 1000).toISOString() : "unknown";
		const first = firstLine(instance.hide, field(item, "message"));
		return `facebook ${text(field(item, "id"))} ${when}${first === "" ? "" : ` ${first}`}`;
	});
	for (const n of numbers(folder, project)) {
		let draft: Draft | undefined;
		try {
			draft = readDraft(folder, project, n);
		} catch {
			continue;
		}
		const [slot, first] = [draft?.states.instagram, firstLine(instance.hide, draft?.text)];
		if (slot?.state === "scheduled") lines.push(`instagram ${project}/${n} ${slot.at}${first === "" ? "" : ` ${first}`}`);
	}
	return lines.length === 0 ? ["no scheduled posts"] : lines;
}
