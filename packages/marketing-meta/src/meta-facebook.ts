import type { Video } from "./draft-video.ts";
import { keepReel, type Network, setState } from "./drafts.ts";
import { field, mask, send, text } from "./graph-api.ts";
import { scheduledPostOf } from "./meta-post.ts";
import { finishReel, processingNote, reelLink, uploadReel } from "./meta-reel.ts";
import type { Write } from "./meta-writes.ts";

// The Facebook side of a publish or schedule (spec/roadmap.md, entries 123 and 133): the Page post or the reel, and how
// a write Meta did not take is recorded, Instagram's too. docs/commands/meta.md.

type When = { readonly at: number; readonly utc: string };

// A write Meta refused, recorded `failed` with Meta's line, or `unknown` when Meta never answered, the video `id` of a
// reel Meta gave one kept on either so `delete` can remove it; the error to print.
export function failure({ host, project, n }: Write, network: Network, error: unknown, id?: string): Error {
	const { message, cause } = error as Error;
	const state = cause === "unanswered" ? ("unknown" as const) : ("failed" as const);
	setState(host.folder, project, n, network, { state, ...(id === undefined ? {} : { id }), line: message });
	const remove = id === undefined ? "" : `; arthur meta delete facebook ${id} removes what Meta holds of it`;
	const next = state === "unknown" ? "nothing retries on its own; check arthur meta posts before asking again" : `it goes out again only on a new yes${remove}`;
	return new Error(`${message}; ${network} recorded ${state} on draft ${project}/${n}: ${next}`, { cause });
}

// `POST /{page}/photos` with the picture as `source`, the text as `message` and the draft's alt text, when it has one,
// as `alt_text_custom` (a schedule adds `published=false` and `scheduled_publish_time`), a text only `POST /{page}/feed`.
export async function facebookPost(write: Write, when?: When): Promise<string> {
	const { instance, piece, project, n, draft, picture } = write;
	const form: Record<string, string | Buffer> = { message: draft.text, ...(when === undefined ? {} : { published: "false", scheduled_publish_time: String(when.at) }) };
	if (picture !== undefined) form.source = picture;
	if (picture !== undefined && draft.alt !== undefined) form.alt_text_custom = draft.alt;
	let id: string;
	try {
		const answer = await send(instance, "POST", `${piece.page}/${picture === undefined ? "feed" : "photos"}`, form, `the ${picture === undefined ? "post" : "photo post"} of ${project}/${n}`, "pages_manage_posts");
		id = mask(instance.hide, text(field(answer, "post_id") ?? field(answer, "id")));
	} catch (error) {
		throw failure(write, "facebook", error);
	}
	// A scheduled photo comes back as its bare photo id (AR0802): its post is recorded, the photo id while the post cannot be read.
	if (!id.includes("_")) id = (await scheduledPostOf(instance, piece, project, id).catch(() => undefined)) ?? id;
	const link = `https://www.facebook.com/${id}`;
	setState(write.host.folder, project, n, "facebook", when === undefined ? { state: "published", id, link } : { state: "scheduled", id, at: when.utc });
	return when === undefined ? `facebook: published ${id} ${link}` : `facebook: scheduled ${id} for ${when.utc}`;
}

// A reel: uploaded, then published or scheduled by the finish call, and recorded as soon as Meta took it, so a command
// killed while it reads the processing never loses that it went. Meta's processing error turns it `failed`.
export async function facebookReel(write: Write, when?: When): Promise<string> {
	const { host, instance, piece, project, n, draft, video } = write;
	const [name, at] = [`${project}/${n}`, when === undefined ? {} : { at: when.utc }];
	let id: string | undefined;
	try {
		// The caller refused a reel without its video. The id is kept outside the draft too: an edit, a drop or a later publish loses it.
		id = await uploadReel(instance, piece, name, video as Video, (given) => {
			keepReel(host.folder, project, (id = given));
			setState(host.folder, project, n, "facebook", { state: "publishing", id, ...at });
		});
		await finishReel(instance, piece, name, draft, id, when?.at);
	} catch (error) {
		throw failure(write, "facebook", error, id);
	}
	const went = when === undefined ? { state: "published" as const, id } : { state: "scheduled" as const, id, at: when.utc };
	setState(host.folder, project, n, "facebook", went);
	let note: string;
	try {
		note = await processingNote(instance, id, name);
	} catch (error) {
		throw failure(write, "facebook", error, id);
	}
	const link = when === undefined ? await reelLink(instance, id, name) : undefined;
	setState(host.folder, project, n, "facebook", { ...went, ...(link === undefined ? {} : { link }), ...(note === "" ? {} : { line: note }) });
	const done = when === undefined ? `published reel ${id}${link === undefined ? "" : ` ${link}`}` : `scheduled reel ${id} for ${when.utc}`;
	return `facebook: ${done}${note === "" ? "" : ` (${note})`}`;
}
