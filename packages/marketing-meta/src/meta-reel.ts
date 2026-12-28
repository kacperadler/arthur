import { setTimeout as sleep } from "node:timers/promises";
import type { Video } from "./draft-video.ts";
import type { Draft } from "./drafts.ts";
import { call, failed, field, type Instance, mask, send, text } from "./graph-api.ts";
import type { MetaPiece } from "./meta-page.ts";
import { upload } from "./rupload.ts";

// A Facebook Reel (spec/roadmap.md, entry 133): `upload_phase=start` gives the video id, the bytes go up (resumed once),
// `upload_phase=finish` publishes or schedules it; then Meta's processing is read, and its link.
// https://developers.facebook.com/documentation/video-api/guides/reels-publishing

// How often, and how many times, a reel Meta is still processing is read again.
const [POLL_MS, POLLS] = [3000, 10];

// A throttle names Meta's reel limit; `cause` is what the draft records the failure by.
function reelError(error: unknown, cause: unknown): Error {
	const limit = (error as Error).cause === "throttled" ? "; Meta lets a Page publish at most 30 reels through the API in 24 hours" : "";
	return new Error(`${(error as Error).message}${limit}`, { cause });
}

// The video on Meta, unpublished: its id, told to `gave` as soon as Meta answers it, so an upload that then fails keeps
// it too. Nothing is public before the finish call, so no failure here leaves the post `unknown`. An upload cut off is
// resumed once, from what Meta says it holds.
export async function uploadReel(instance: Instance, piece: MetaPiece, name: string, video: Video, gave: (id: string) => void): Promise<string> {
	try {
		const started = await send(instance, "POST", `${piece.page}/video_reels`, { upload_phase: "start" }, `the reel upload of ${name}`, "pages_manage_posts");
		const id = text(field(started, "video_id"));
		if (!/^\d{1,30}$/.test(id)) throw failed(instance, `Meta gave no video id for the reel of ${name}`);
		gave(id);
		const what = `the upload of reel ${id} of ${name}`;
		try {
			await upload(instance, "video-upload", id, video, 0, what);
		} catch {
			const read = await call(instance, id, { fields: "status" }, what, "pages_read_engagement");
			const sent = field(field(field(read, "status"), "uploading_phase"), "bytes_transfered");
			const offset = typeof sent === "number" && Number.isInteger(sent) && sent >= 0 && sent <= video.size ? sent : 0;
			if (offset < video.size) await upload(instance, "video-upload", id, video, offset, what);
		}
		return id;
	} catch (error) {
		throw reelError(error, undefined);
	}
}

// Publishes the uploaded reel, or schedules it on Meta at `at` (Unix seconds), the draft's text its description.
export async function finishReel(instance: Instance, piece: MetaPiece, name: string, draft: Draft, id: string, at?: number): Promise<void> {
	const form = {
		upload_phase: "finish",
		video_id: id,
		...(at === undefined ? { video_state: "PUBLISHED" } : { video_state: "SCHEDULED", scheduled_publish_time: String(at) }),
		...(draft.text === "" ? {} : { description: draft.text }),
		...(draft.ai === true ? { is_ai_generated: "true" } : {}),
	};
	try {
		const answer = await send(instance, "POST", `${piece.page}/video_reels`, form, `the finish of reel ${id} of ${name}`, "pages_manage_posts");
		if (field(answer, "success") !== true) throw failed(instance, `Meta did not confirm the finish of reel ${id} of ${name}`, "unanswered");
	} catch (error) {
		throw reelError(error, (error as Error).cause);
	}
}

// Meta's processing of a finished reel: its error throws; "" once processed, else what is left unsettled. The reads are
// a fixed list, so no change to the loop reads without end.
export async function processingNote(instance: Instance, id: string, name: string): Promise<string> {
	for (const poll of Array.from({ length: POLLS }, (_, index) => index + 1)) {
		let status: unknown;
		try {
			status = field(await call(instance, id, { fields: "status" }, `the processing of reel ${id} of ${name}`, "pages_read_engagement"), "status");
		} catch (error) {
			return `its processing could not be read: ${(error as Error).message}`;
		}
		const whole = text(field(status, "video_status"));
		const why = ["processing_phase", "publishing_phase"].map((phase) => field(field(field(status, phase), "error"), "message")).find((message) => typeof message === "string");
		if (why !== undefined || ["error", "expired", "upload_failed"].includes(whole)) throw failed(instance, `Meta could not process reel ${id} of ${name}: ${why ?? `video_status ${whole}`}`);
		// The guide writes both `complete` and `completed`.
		if (text(field(field(status, "processing_phase"), "status")).startsWith("complete")) return "";
		if (poll < POLLS) await sleep(POLL_MS);
	}
	return `Meta was still processing it after ${POLLS} reads, ${POLL_MS / 1000} s apart`;
}

// The reel's public link from its `permalink_url`, a path on facebook.com or a whole URL; undefined when Meta gives none.
export async function reelLink(instance: Instance, id: string, name: string): Promise<string | undefined> {
	const link = await call(instance, id, { fields: "permalink_url" }, `the link of reel ${id} of ${name}`, "pages_read_engagement").then((video) => field(video, "permalink_url"), () => undefined);
	if (typeof link !== "string") return undefined;
	return mask(instance.hide, text(link.startsWith("/") ? `https://www.facebook.com${link}` : link));
}

// Before a reel is deleted: false when Meta holds it no more; a video that is not from the project's Page is refused.
export async function ownReel(instance: Instance, piece: MetaPiece, project: string, id: string): Promise<boolean> {
	let video: unknown;
	try {
		video = await call(instance, id, { fields: "from" }, `the reel ${id} of ${project}`, "pages_read_engagement");
	} catch (error) {
		if ((error as Error).cause === "missing") return false;
		throw error;
	}
	if (field(field(video, "from"), "id") !== piece.page) throw failed(instance, `${id} is not a video of project ${project}'s Page (${piece.page}), so it is not deleted`);
	return true;
}
