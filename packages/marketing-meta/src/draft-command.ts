import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { badAlt, badPicture, badText, claim, type Draft, hashOf, numbers, parseNetworks, pictureOf, readDraft, where, writeDraft, writePicture } from "./drafts.ts";
import type { MetaPiece } from "./meta-page.ts";

// `arthur meta drafts|draft new|edit|show|drop` (spec/roadmap.md, entry 123): a post an agent writes before the owner
// decides on it, kept in the plugin's own folder with a copy of its picture. The picture is checked first, then the
// caption; an edit changes the draft's key, so an old decision no longer fits; a scheduled, publishing, published or
// unknown draft is neither edited nor dropped. docs/commands/meta.md.

// The lines to print; a refusal throws one line. The caller checked the verb, the word count and the flags.
export function draftCommand(folder: string, piece: MetaPiece, project: string, verb: string, words: readonly string[], flags: ReadonlyMap<string, string>): string[] {
	if (verb === "drafts") return list(folder, project);
	if (verb === "draft new") return save(folder, piece, project, undefined, flags);
	const n = words[0] ?? "";
	if (!/^\d{1,6}$/.test(n)) throw new Error(`${n} is not a draft number; arthur meta drafts lists them`);
	const draft = readDraft(folder, project, n);
	if (draft === undefined) throw new Error(`draft ${project}/${n} does not exist; arthur meta drafts lists them`);
	if (verb === "draft show") return show(folder, project, n, draft);
	// An edit or drop of a scheduled, publishing, published or unknown draft is refused: what is live, waiting, being sent
	// or unconfirmed on Meta is not changed under the owner's recorded yes.
	for (const network of draft.networks) {
		const state = draft.states[network]?.state;
		if (state === "scheduled" || state === "publishing" || state === "published" || state === "unknown")
			throw new Error(`draft ${project}/${n} is ${state} on ${network}: a scheduled, publishing, published or unknown draft is not edited or dropped`);
	}
	if (verb === "draft edit") return save(folder, piece, project, n, flags, draft);
	rmSync(where(folder, project, n), { recursive: true, force: true });
	return [`draft ${project}/${n} dropped`];
}

// The file a flag names, whole; a path that cannot be read is one line naming the flag, the path and the code. `ads add` reads its files with it.
export function bytesOf(flag: string, path: string): Buffer {
	try {
		return readFileSync(path);
	} catch (error) {
		throw new Error(`${flag} ${path}: cannot read it (${(error as NodeJS.ErrnoException).code ?? "unreadable"})`);
	}
}

// `draft new` (no `n` yet) and `draft edit` share one writer: the picture checked first, then the caption; a changed
// draft starts over, every network state back to `draft`, and the key hash follows the content.
function save(folder: string, piece: MetaPiece, project: string, n: string | undefined, flags: ReadonlyMap<string, string>, draft?: Draft): string[] {
	if (draft !== undefined && flags.size === 0) throw new Error("nothing to change: give --text-file, --picture, --networks or --alt");
	const networks = flags.has("--networks") || draft === undefined ? parseNetworks(flags.get("--networks") ?? "") : draft.networks;
	if (networks === undefined) throw new Error(`--networks ${flags.get("--networks")}: a comma-separated list of facebook and instagram, each at most once`);
	if (networks.includes("instagram") && piece.instagram === undefined) throw new Error(`project ${project} names no instagram in its marketingMeta.project(...); its Facebook Page alone`);
	const picture = flags.has("--picture") ? bytesOf("--picture", flags.get("--picture") ?? "") : n === undefined ? undefined : pictureOf(folder, project, n);
	const bad = picture === undefined ? undefined : badPicture(picture, networks);
	if (bad !== undefined) throw new Error(bad);
	// The alt text describes the picture for people who cannot see it; an edit keeps the kept one unless --alt changes it.
	const alt = flags.has("--alt") ? flags.get("--alt") : draft?.alt;
	if (alt !== undefined && picture === undefined) throw new Error("--alt describes a picture and this draft has none: give --picture too");
	const blind = alt === undefined ? undefined : badAlt(alt);
	if (blind !== undefined) throw new Error(blind);
	const text = flags.has("--text-file") || draft === undefined ? bytesOf("--text-file", flags.get("--text-file") ?? "").toString("utf8") : draft.text;
	if (text.trim() === "" && picture === undefined) throw new Error("an empty text with no picture: nothing to post");
	const wordy = badText(text);
	if (wordy !== undefined) throw new Error(wordy);
	const at = n ?? claim(folder, project);
	if (flags.has("--picture") && picture !== undefined) writePicture(folder, project, at, picture);
	writeDraft(folder, project, at, { text, ...(alt === undefined ? {} : { alt }), networks, states: Object.fromEntries(networks.map((network) => [network, { state: "draft" }])) });
	return [n === undefined ? `draft ${project}/${at}` : `draft ${project}/${at} edited: its key changed, so an old decision no longer fits`];
}

function show(folder: string, project: string, n: string, draft: Draft): string[] {
	const picture = pictureOf(folder, project, n);
	const states = draft.networks.map((network) => {
		const state = draft.states[network];
		return `${network}: ${state?.state}${state?.id === undefined ? "" : ` ${state.id}`}${state?.at === undefined ? "" : ` at ${state.at}`}${state?.link === undefined ? "" : ` ${state.link}`}${state?.line === undefined ? "" : ` (${state.line})`}`;
	});
	const kept = picture === undefined ? "none" : join(where(folder, project, n), "picture.jpg");
	return [`draft ${project}/${n}`, `networks: ${draft.networks.join(", ")}`, ...states, `picture: ${kept}`, ...(draft.alt === undefined ? [] : [`alt: ${draft.alt}`]), `key: ${hashOf(draft, picture)}`, "text:", ...draft.text.split("\n")];
}

function list(folder: string, project: string): string[] {
	const all = numbers(folder, project);
	if (all.length === 0) return ["no drafts"];
	return all.map((n) => {
		const draft = readDraft(folder, project, n);
		const first = draft?.text.split("\n")[0] ?? "";
		return `${project}/${n} ${draft?.networks.map((network) => `${network}:${draft.states[network]?.state}`).join(" ")}${first === "" ? "" : ` ${first}`}`;
	});
}
