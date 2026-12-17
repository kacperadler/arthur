import { call, field, type Instance, text } from "./graph-api.ts";
import type { MetaPiece } from "./meta-page.ts";

// The Page post behind a draft's Facebook id (AR0802). `POST /{page}/photos` answers `id`, the photo's, and `post_id`, the
// post's (the page/photos reference, Return Type); for a scheduled photo Meta leaves `post_id` out. The post holds the photo
// as its attachment's `target` (the story-attachment reference), so it is found through `attachments{target{id}}`, never by
// joining the Page id and the photo id. The scheduled posts are read 100 a page, at most PAGES pages, so the read ends.
const [FIELDS, PAGES] = ["id,attachments{target{id}}", 10];

const photos = (post: unknown): string[] => {
	const data = field(field(post, "attachments"), "data");
	return Array.isArray(data) ? data.map((each) => text(field(field(each, "target"), "id"))) : [];
};

// The scheduled post of the project's Page holding `photo`, undefined when the whole edge was read and none does (deleted, or published); a
// read that cannot reach its end is refused, never taken for none. Only a post id of the Page itself counts, so its delete stays on it (AR0785).
export async function scheduledPostOf(instance: Instance, piece: MetaPiece, project: string, photo: string): Promise<string | undefined> {
	for (let page = 0, after = ""; page < PAGES; page++) {
		const query = { fields: FIELDS, limit: "100", ...(after === "" ? {} : { after }) };
		const answer = await call(instance, `${piece.page}/scheduled_posts`, query, `the scheduled posts of ${project}`, "pages_read_engagement");
		const data = field(answer, "data");
		const id = text(field((Array.isArray(data) ? data : []).find((each) => photos(each).includes(photo)), "id"));
		if (/^\d{1,30}$/.test(id.slice(piece.page.length + 1)) && id.startsWith(`${piece.page}_`)) return id;
		if (field(field(answer, "paging"), "next") === undefined) return undefined;
		const next = field(field(field(answer, "paging"), "cursors"), "after");
		if (typeof next !== "string") break;
		after = next;
	}
	throw new Error(`instance ${instance.label}: the scheduled posts of ${project} were not read to their end (over ${PAGES} pages, or a next page without its cursor), so photo ${photo} was not found: arthur meta scheduled shows them`);
}

// The photo ids the post `id` holds, read before it is deleted, so a draft that kept the bare photo id is found too.
export async function photosOf(instance: Instance, id: string, project: string): Promise<string[]> {
	return photos(await call(instance, id, { fields: FIELDS }, `the post ${id} of ${project}`, "pages_read_engagement"));
}

// The post to delete for the recorded `id`: a bare photo id looked up among the scheduled posts, a post id read; undefined
// when Meta holds it no more (a post id Meta answers does not exist, a photo no scheduled post holds).
export async function postOf(instance: Instance, piece: MetaPiece, project: string, id: string): Promise<string | undefined> {
	if (!id.includes("_")) return scheduledPostOf(instance, piece, project, id);
	try {
		await call(instance, id, { fields: "id" }, `the scheduled post ${id} of ${project}`, "pages_read_engagement");
		return id;
	} catch (error) {
		if ((error as Error).cause === "missing") return undefined;
		throw error;
	}
}
