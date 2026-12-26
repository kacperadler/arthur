import { request as http } from "node:http";
import { request as https } from "node:https";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { chunksOf, type Video } from "./draft-video.ts";
import { failed, field, type Instance } from "./graph-api.ts";

// Meta's resumable upload (spec/roadmap.md, entry 133): the video's bytes from `offset` to
// `<uploadUrl's host>/<route>/<its version>/<id>`, built here, never an URL Meta answers, so the bytes and the token go
// only to the configured host; the token in `Authorization: OAuth`, no redirect followed, the file streamed.
// https://developers.facebook.com/documentation/video-api/guides/reels-publishing

export const UPLOAD_TIMEOUT_SECONDS = 15 * 60;

// The two documented routes: a Facebook video's (entry 133) and an Instagram container's (entry 134).
export async function upload(instance: Instance, route: "video-upload" | "ig-api-upload", id: string, video: Video, offset: number, what: string): Promise<void> {
	const { origin, version } = instance.uploads;
	const url = new URL(`${origin}/${route}/${version}/${id}`);
	const headers = { Authorization: `OAuth ${instance.token}`, offset: String(offset), file_size: String(video.size), "Content-Type": "application/octet-stream", "Content-Length": String(video.size - offset) };
	const signal = AbortSignal.timeout(UPLOAD_TIMEOUT_SECONDS * 1000);
	// A client's response always has its status; its type alone says it may not.
	const answered = Promise.withResolvers<readonly [number | undefined, string]>();
	let response: readonly [number | undefined, string];
	try {
		const sent = (url.protocol === "https:" ? https : http)(url, { method: "POST", headers, signal }, (incoming) => {
			let body = "";
			incoming.setEncoding("utf8");
			incoming.on("data", (chunk: string) => void (body += chunk));
			incoming.on("end", () => answered.resolve([incoming.statusCode, body]));
			incoming.on("error", answered.reject);
		});
		sent.on("error", answered.reject);
		pipeline(Readable.from(chunksOf(video.fd, offset)), sent).catch(answered.reject);
		response = await answered.promise;
	} catch (error) {
		if (signal.aborted) throw failed(instance, `no answer in ${UPLOAD_TIMEOUT_SECONDS} s from ${origin} for ${what}`);
		throw failed(instance, `${what} was cut off (${(error as NodeJS.ErrnoException).code ?? (error as Error).message})`);
	}
	const [status, body] = response;
	let answer: unknown;
	try {
		answer = JSON.parse(body);
	} catch {
		answer = undefined;
	}
	if (status === 200 && field(answer, "success") === true) return;
	// rupload's errors come as `debug_info`, the Graph API's as `error`.
	const said = field(field(answer, "debug_info"), "message") ?? field(field(answer, "error"), "message");
	throw failed(instance, `${origin} answered ${status} for ${what}${typeof said === "string" ? `: ${said}` : ""}`);
}
