import { setTimeout as sleep } from "node:timers/promises";
import { badPicture, badText, type Draft } from "./drafts.ts";
import { call, field, type Instance, mask, send, text } from "./graph-api.ts";
import { type MetaPiece, publishingLimit, readPage } from "./meta-page.ts";

// One Instagram photo post (spec/roadmap.md, entry 124). Meta fetches the picture from a URL and Arthur exposes nothing:
// the picture goes to the Page as an unpublished temporary photo, whose own Meta URL the container reads; the container
// is read until `FINISHED`, then published. https://developers.facebook.com/documentation/instagram-platform/content-publishing

// How often, and how many times, a container still `IN_PROGRESS` is read again before the post counts as failed.
const [POLL_MS, POLLS] = [1000, 10];

// Why the draft cannot go to Instagram, checked before the decision and before any request: a reel (not built yet), no
// Instagram account in the piece, no picture (Instagram posts one), or a picture or caption over Instagram's limits (a
// hand-edited draft too).
export function instagramRefusal(piece: MetaPiece, project: string, n: string, draft: Draft, picture: Buffer | undefined): string | undefined {
	if (draft.kind === "reel") return `draft ${project}/${n} is a reel, and Instagram Reels are not built yet (roadmap 134): arthur meta draft edit ${n} --networks facebook`;
	if (piece.instagram === undefined) return `project ${project} names no instagram in its marketingMeta.project(...); its Facebook Page alone`;
	if (picture === undefined) return `draft ${project}/${n} has no picture, which an Instagram post needs: arthur meta draft edit ${n} --picture <jpeg>`;
	return badPicture(picture, ["instagram"]) ?? badText(draft.text);
}

// Posts it, the checks of `instagramRefusal` passed; returns the media id and its permalink, when Meta gave one. Only a
// failure of `media_publish` itself keeps the `unanswered` cause: before it nothing is on Instagram. A throttle keeps
// `throttled` wherever it came, for the slot timer. The temporary photo's URL joins `instance.hide`, never printed.
export async function instagramPost(instance: Instance, piece: MetaPiece, project: string, n: string, draft: Draft, picture: Buffer): Promise<{ readonly id: string; readonly link?: string }> {
	const [ig, what] = [piece.instagram ?? "", `the Instagram post of ${project}/${n}`];
	let container: string;
	try {
		await readPage(instance, piece, project);
		const { used, total } = await publishingLimit(instance, ig, project);
		if (used !== undefined && total !== undefined && used >= total) throw new Error(`instance ${instance.label}: Instagram account ${ig} published ${used} of its ${total} posts in 24 hours, Meta's limit, so ${what} waits for a new yes once one leaves the window`);
		const photo = await send(instance, "POST", `${piece.page}/photos`, { source: picture, published: "false", temporary: "true" }, `the temporary photo of ${project}/${n}`, "pages_manage_posts");
		const read = await call(instance, text(field(photo, "id")), { fields: "images" }, `the temporary photo's URL of ${project}/${n}`, "pages_read_engagement");
		const images = Array.isArray(field(read, "images")) ? (field(read, "images") as readonly unknown[]) : [];
		const url = field(images.toSorted((a, b) => Number(field(b, "width")) - Number(field(a, "width")))[0], "source");
		if (typeof url !== "string" || !url.startsWith("https://")) throw new Error(`instance ${instance.label}: Meta gave no https URL of the temporary photo of ${project}/${n}`);
		instance.hide.push(url);
		const fields = { image_url: url, caption: draft.text, ...(draft.alt === undefined ? {} : { alt_text: draft.alt }), ...(draft.ai === true ? { is_ai_generated: "true" } : {}) };
		const made = await send(instance, "POST", `${ig}/media`, fields, `the Instagram container of ${project}/${n}`, "instagram_content_publish");
		container = text(field(made, "id"));
		await finished(instance, container, project, n);
	} catch (error) {
		throw new Error((error as Error).message, (error as Error).cause === "throttled" ? { cause: "throttled" } : undefined);
	}
	const published = await send(instance, "POST", `${ig}/media_publish`, { creation_id: container }, what, "instagram_content_publish");
	const id = mask(instance.hide, text(field(published, "id")));
	const link = await mediaNode(instance, id, project).then((node) => field(node, "permalink"), () => undefined);
	return { id, ...(typeof link === "string" ? { link: mask(instance.hide, text(link)) } : {}) };
}

// The container read until `FINISHED`; `ERROR` or `EXPIRED`, or `IN_PROGRESS` at every read, is a failure naming it
// (https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-container). The
// reads are a fixed list, so no change to the loop reads without end.
async function finished(instance: Instance, container: string, project: string, n: string): Promise<void> {
	for (const poll of Array.from({ length: POLLS }, (_, index) => index + 1)) {
		const read = await call(instance, container, { fields: "status_code,status" }, `the Instagram container ${container} of ${project}/${n}`, "instagram_content_publish");
		const [code, status] = [text(field(read, "status_code")), field(read, "status")];
		if (code === "FINISHED") return;
		const why = mask(instance.hide, `instance ${instance.label}: the Instagram container ${container} of ${project}/${n} is ${code}${status === undefined ? "" : ` (${text(status)})`}`);
		if (code !== "IN_PROGRESS" || poll === POLLS) throw new Error(code === "IN_PROGRESS" ? `${why} after ${POLLS} reads, ${POLL_MS / 1000} s apart` : why);
		await sleep(POLL_MS);
	}
}

// The IG Media's owner and permalink (https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media).
export function mediaNode(instance: Instance, id: string, project: string): Promise<unknown> {
	return call(instance, id, { fields: "owner,permalink" }, `the Instagram post ${id} of ${project}`, "instagram_basic");
}
