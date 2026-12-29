import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { draftAt, holding, settle } from "./draft-sending.ts";
import { badVideo, keptDigest, videoOf, writeVideo } from "./draft-video.ts";
import { badAi, badAlt, badCover, badPicture, badText, claim, coverOf, type Draft, hashOf, numbers, parseNetworks, pictureOf, readDraft, where, writeCover, writeDraft, writePicture } from "./drafts.ts";
import type { MetaPiece } from "./meta-page.ts";

// `arthur meta drafts|draft new|edit|show|drop` (spec/roadmap.md, entries 123 and 133): a post or a reel an agent writes
// before the owner decides on it, kept in the plugin's own folder with a copy of its picture, or of its video and cover.
// The media is checked first, then the caption; an edit changes the draft's key, so an old decision no longer fits; a
// scheduled, publishing, published or unknown draft is neither edited nor dropped. What a killed command left
// `publishing` is `unknown` from the next of these on, which says so (draft-sending.ts). docs/commands/meta.md.

// The lines to print; a refusal throws one line. The caller checked the verb, the word count and the flags.
export async function draftCommand(folder: string, piece: MetaPiece, project: string, verb: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<string[]> {
	if (verb === "drafts") return [...numbers(folder, project).flatMap((each) => settle(folder, project, each) ?? []), ...list(folder, project)];
	if (verb === "draft new") return save(folder, piece, project, undefined, flags);
	const n = words[0] ?? "";
	if (!/^\d{1,6}$/.test(n)) throw new Error(`${n} is not a draft number; arthur meta drafts lists them`);
	if (verb === "draft show") return [settle(folder, project, n) ?? [], show(folder, project, n, draftAt(folder, project, n))].flat();
	return holding(folder, project, n, (draft) => {
		// An edit or drop of a scheduled, published or unknown draft is refused, as `holding` refuses one being sent: what is
		// live, waiting or unconfirmed on Meta is not changed under the owner's recorded yes.
		for (const network of draft.networks) {
			const state = draft.states[network]?.state;
			if (state === "scheduled" || state === "published" || state === "unknown") throw new Error(`draft ${project}/${n} is ${state} on ${network}: a scheduled, publishing, published or unknown draft is not edited or dropped`);
		}
		if (verb === "draft edit") return save(folder, piece, project, n, flags, draft);
		rmSync(where(folder, project, n), { recursive: true, force: true });
		return [`draft ${project}/${n} dropped`];
	});
}

// The file a flag names, whole; a path that cannot be read is one line naming the flag, the path and the code. `ads add` reads its files with it.
export function bytesOf(flag: string, path: string): Buffer {
	try {
		return readFileSync(path);
	} catch (error) {
		throw new Error(`${flag} ${path}: cannot read it (${(error as NodeJS.ErrnoException).code ?? "unreadable"})`);
	}
}

// `draft new` (no `n` yet) and `draft edit` share one writer: the media checked first, then the caption; a changed
// draft starts over, every network state back to `draft`, and the key hash follows the content.
function save(folder: string, piece: MetaPiece, project: string, n: string | undefined, flags: ReadonlyMap<string, string>, draft?: Draft): string[] {
	if (draft !== undefined && flags.size === 0) throw new Error("nothing to change: give --text-file, --picture, --video, --cover, --ai, --no-ai, --networks or --alt");
	const given = flags.get("--kind");
	if (given !== undefined && given !== "reel") throw new Error(`--kind ${given}: reel, or leave it out for a post; Stories are not built yet (roadmap 135)`);
	const reel = (draft?.kind ?? given) === "reel";
	if (reel && (flags.has("--picture") || flags.has("--alt"))) throw new Error("a reel takes no picture: give --video, and --cover for Instagram");
	if (!reel && (flags.has("--video") || flags.has("--cover"))) throw new Error("--video and --cover are a reel's: make one with arthur meta draft new --kind reel --networks <nets> --video <mp4|mov>");
	if (flags.has("--ai") && flags.has("--no-ai")) throw new Error("--ai and --no-ai: give one");
	const networks = flags.has("--networks") || draft === undefined ? parseNetworks(flags.get("--networks") ?? "") : draft.networks;
	if (networks === undefined) throw new Error(`--networks ${flags.get("--networks")}: a comma-separated list of facebook and instagram, each at most once`);
	if (networks.includes("instagram") && piece.instagram === undefined) throw new Error(`project ${project} names no instagram in its marketingMeta.project(...); its Facebook Page alone`);
	const picture = flags.has("--picture") ? bytesOf("--picture", flags.get("--picture") ?? "") : n === undefined ? undefined : pictureOf(folder, project, n);
	const bad = picture === undefined ? undefined : badPicture(picture, networks);
	if (bad !== undefined) throw new Error(bad);
	// A reel's video, the one given or else the one kept, is checked again against the networks' caps.
	const video = !reel ? undefined : (flags.get("--video") ?? (n === undefined ? undefined : videoOf(folder, project, n)));
	if (reel && video === undefined) throw new Error("a reel needs a video: give --video <mp4|mov>");
	const unfit = video === undefined ? undefined : badVideo(video, networks);
	if (unfit !== undefined) throw new Error(unfit);
	const cover = flags.has("--cover") ? bytesOf("--cover", flags.get("--cover") ?? "") : undefined;
	const uncovered = cover === undefined ? undefined : badCover(cover);
	if (uncovered !== undefined) throw new Error(uncovered);
	const ai = flags.has("--ai") || (draft?.ai === true && !flags.has("--no-ai"));
	const unmarked = badAi({ ai, kind: reel ? "reel" : "post", networks }, picture);
	if (unmarked !== undefined) throw new Error(unmarked);
	// The alt text describes the picture for people who cannot see it; an edit keeps the kept one unless --alt changes it.
	const alt = flags.has("--alt") ? flags.get("--alt") : draft?.alt;
	if (alt !== undefined && picture === undefined) throw new Error("--alt describes a picture and this draft has none: give --picture too");
	const blind = alt === undefined ? undefined : badAlt(alt);
	if (blind !== undefined) throw new Error(blind);
	const text = flags.has("--text-file") ? bytesOf("--text-file", flags.get("--text-file") ?? "").toString("utf8") : (draft?.text ?? "");
	if (!reel && text.trim() === "" && picture === undefined) throw new Error("an empty text with no picture: nothing to post");
	const wordy = badText(text);
	if (wordy !== undefined) throw new Error(wordy);
	const at = n ?? claim(folder, project);
	if (flags.has("--picture") && picture !== undefined) writePicture(folder, project, at, picture);
	if (flags.has("--video") && video !== undefined) writeVideo(folder, project, at, video);
	if (cover !== undefined) writeCover(folder, project, at, cover);
	const marks = { ...(reel ? { kind: "reel" as const } : {}), ...(ai ? { ai } : {}) };
	writeDraft(folder, project, at, { ...marks, text, ...(alt === undefined ? {} : { alt }), networks, states: Object.fromEntries(networks.map((network) => [network, { state: "draft" }])) });
	return [n === undefined ? `draft ${project}/${at}` : `draft ${project}/${at} edited: its key changed, so an old decision no longer fits`];
}

function show(folder: string, project: string, n: string, draft: Draft): string[] {
	const reel = draft.kind === "reel";
	const [picture, cover] = [pictureOf(folder, project, n), coverOf(folder, project, n)];
	const states = draft.networks.map((network) => {
		const state = draft.states[network];
		return `${network}: ${state?.state}${state?.id === undefined ? "" : ` ${state.id}`}${state?.at === undefined ? "" : ` at ${state.at}`}${state?.link === undefined ? "" : ` ${state.link}`}${state?.line === undefined ? "" : ` (${state.line})`}`;
	});
	const kept = picture === undefined ? "none" : join(where(folder, project, n), "picture.jpg");
	const media = reel
		? [`video: ${videoOf(folder, project, n) ?? "none"}`, `cover: ${cover === undefined ? "none" : `${join(where(folder, project, n), "cover.jpg")} (Instagram's: Meta picks a Facebook Reel's cover from the video)`}`]
		: [`picture: ${kept}`, ...(draft.alt === undefined ? [] : [`alt: ${draft.alt}`])];
	const key = hashOf(draft, picture, undefined, reel ? { video: keptDigest(folder, project, n), cover } : undefined);
	return [`draft ${project}/${n}`, ...(reel ? ["kind: reel"] : []), ...(draft.ai === true ? ["ai: yes"] : []), `networks: ${draft.networks.join(", ")}`, ...states, ...media, `key: ${key}`, "text:", ...draft.text.split("\n")];
}

function list(folder: string, project: string): string[] {
	const all = numbers(folder, project);
	if (all.length === 0) return ["no drafts"];
	return all.map((n) => {
		const draft = readDraft(folder, project, n);
		const first = draft?.text.split("\n")[0] ?? "";
		const marks = `${draft?.kind === "reel" ? "reel " : ""}${draft?.ai === true ? "ai " : ""}`;
		return `${project}/${n} ${marks}${draft?.networks.map((network) => `${network}:${draft.states[network]?.state}`).join(" ")}${first === "" ? "" : ` ${first}`}`;
	});
}
