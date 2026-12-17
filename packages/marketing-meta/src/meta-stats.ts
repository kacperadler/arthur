import { call, field, type Instance, text } from "./graph-api.ts";
import { type MetaPiece, readPage } from "./meta-page.ts";

// `arthur meta stats` (spec/roadmap.md, entry 125): each recent post's reach and engagement with the instance's Page
// token. Facebook from /<post id>/insights (https://developers.facebook.com/documentation/pages-api/platforminsights/page,
// 2026-12-14), the deprecated post_impressions* metrics replaced as Meta's deprecated-metrics page says; Instagram
// from /<media id>/insights (https://developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights, 2026-12-14).

const FACEBOOK = "post_total_media_view_unique,post_media_view,post_reactions_by_type_total,post_clicks";
const INSTAGRAM = "reach,views,likes,comments,shares,saved,total_interactions";

type Line = { readonly at: number; readonly line: string };

// The latest posts of the networks `--network` keeps, one line each with its numbers, the newest first.
export async function statsCommand(instance: Instance, piece: MetaPiece, project: string, network: string | undefined, limit: number): Promise<string[]> {
	if (network === "instagram" && piece.instagram === undefined) throw new Error(`project ${project} names no instagram in its marketingMeta.project(...); its Facebook Page alone`);
	const all: Line[] = [];
	if (network !== "instagram") {
		for (const post of await list(instance, `${piece.page}/published_posts`, "id,created_time", limit, `the posts of ${project}`, "pages_read_engagement")) {
			const id = text(field(post, "id"));
			const read = await call(instance, `${id}/insights`, { metric: FACEBOOK }, `the stats of ${project}'s post ${id}`, "read_insights");
			const when = text(field(post, "created_time"));
			const line = `facebook ${id} ${when} reach ${metric(read, "post_total_media_view_unique")} views ${metric(read, "post_media_view")} reactions ${metric(read, "post_reactions_by_type_total")} clicks ${metric(read, "post_clicks")}`;
			all.push({ at: Date.parse(when) || 0, line });
		}
	}
	if (network !== "facebook" && piece.instagram !== undefined) {
		// The read of the Page that checks the linked account, before anything of Instagram is asked.
		await readPage(instance, piece, project);
		for (const media of await list(instance, `${piece.instagram}/media`, "id,timestamp", limit, `the Instagram posts of ${project}`, "instagram_basic")) {
			const id = text(field(media, "id"));
			const read = await call(instance, `${id}/insights`, { metric: INSTAGRAM }, `the stats of ${project}'s Instagram post ${id}`, "instagram_manage_insights");
			const when = text(field(media, "timestamp"));
			const counts = ["reach", "views", "likes", "comments", "shares", "saved"].map((name) => `${name} ${metric(read, name)}`).join(" ");
			all.push({ at: Date.parse(when) || 0, line: `instagram ${id} ${when} ${counts} interactions ${metric(read, "total_interactions")}` });
		}
	}
	const newest = all.toSorted((a, b) => b.at - a.at).slice(0, limit);
	return newest.length === 0 ? ["no posts"] : newest.map((each) => each.line);
}

async function list(instance: Instance, path: string, fields: string, limit: number, what: string, permission: string): Promise<readonly unknown[]> {
	const answer = await call(instance, path, { fields, limit: String(limit) }, what, permission);
	return Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : [];
}

// One metric of an insights answer: its first value; a by-type map (post_reactions_by_type_total) summed; 0 for what
// Meta left out, since it answers an empty data set, not 0, when a post has no data yet.
function metric(answer: unknown, name: string): number {
	const data = Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : [];
	const values = field(data.find((entry) => field(entry, "name") === name), "values");
	const value = field(Array.isArray(values) ? values[0] : undefined, "value");
	if (typeof value === "number") return value;
	if (typeof value === "object" && value !== null && !Array.isArray(value)) return Object.values(value).reduce<number>((sum, each) => sum + (typeof each === "number" ? each : 0), 0);
	return 0;
}
