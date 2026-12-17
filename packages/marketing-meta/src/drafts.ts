import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withLock } from "@arthur/core/lock";

// A project's drafts (spec/roadmap.md, entry 123): `.arthur/marketing-meta/drafts/<project>/<n>/` holds `draft.json`
// and `picture.jpg`, each written under a temporary name and renamed, so a reader never sees half of one. Each
// network has its own state with Meta's ids and links; the picture and caption checks and the key hash live here too.

export const NETWORKS = ["facebook", "instagram"] as const;
export type Network = (typeof NETWORKS)[number];
// `publishing`: an Instagram slot `arthur run` took and is sending (entry 124), which no command changes meanwhile.
const STATES = ["draft", "scheduled", "publishing", "published", "failed", "unknown", "missed"] as const;
// `at`: the UTC minute a scheduled post goes live; `line`: the one-line failure Meta answered a `failed` post with;
// `key`: an Instagram slot's key hash, the owner's yes the timer publishes it on.
export type NetworkState = { readonly state: (typeof STATES)[number]; readonly id?: string; readonly link?: string; readonly at?: string; readonly line?: string; readonly key?: string };
export type Draft = { readonly text: string; readonly alt?: string; readonly networks: readonly Network[]; readonly states: Readonly<Record<string, NetworkState>> };
// One plain line: an alt with a line break could imitate the text's lines in the key hash (two drafts, one key, one
// yes covering a post the owner never saw) or print a fake line in `draft show`; readDraft holds it so a hand edit
// after the yes cannot rebuild that either (as AR0785 holds the unscheduled post id).
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

const MB = 1024 * 1024;

export const where = (folder: string, project: string, n: string) => join(folder, "drafts", project, n);

// `name` written whole under a temporary name and renamed; the picture goes first, `draft.json` last.
function keep(folder: string, name: string, bytes: string | Buffer): void {
	mkdirSync(folder, { recursive: true });
	const temporary = join(folder, `.${name}.${process.pid}`);
	writeFileSync(temporary, bytes);
	renameSync(temporary, join(folder, name));
}

export function writeDraft(folder: string, project: string, n: string, draft: Draft): void {
	keep(where(folder, project, n), "draft.json", `${JSON.stringify(draft, null, "\t")}\n`);
}

// `run` under the draft's own lock, `draft.lock` beside `draft.json` (the core's lock between processes): the slot timer
// of `arthur run` and a command never change a draft's states at once, so a slot is published or unscheduled, never both.
export function lockDraft<T>(folder: string, project: string, n: string, run: () => T): T {
	return withLock(join(where(folder, project, n), "draft.lock"), run);
}

// One network's state, the draft read again under its lock, so a write of the other network meanwhile is kept.
export function setState(folder: string, project: string, n: string, network: Network, state: NetworkState): void {
	lockDraft(folder, project, n, () => {
		const draft = readDraft(folder, project, n);
		if (draft !== undefined) writeDraft(folder, project, n, { ...draft, states: { ...draft.states, [network]: state } });
	});
}

export function writePicture(folder: string, project: string, n: string, bytes: Buffer): void {
	keep(where(folder, project, n), "picture.jpg", bytes);
}

// `draft new`'s number, claimed by creating its folder alone (AR0795): the one after the highest draft, or the first
// free one of the CLAIM_TRIES above it, so two writers at once never share a folder, its picture or its `draft.json`.
// The tries are a fixed list, not a loop condition, so no change to the loop can create folders without end.
const CLAIM_TRIES = 100;
export function claim(folder: string, project: string): string {
	const parent = join(folder, "drafts", project);
	mkdirSync(parent, { recursive: true });
	const first = Number(numbers(folder, project).at(-1) ?? "0") + 1;
	for (const n of Array.from({ length: CLAIM_TRIES }, (_, i) => String(first + i))) {
		try {
			mkdirSync(join(parent, n));
			return n;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
		}
	}
	throw new Error(`no free draft number: ${project}/${first} to ${project}/${first + CLAIM_TRIES - 1} are taken in ${parent} without a draft.json; remove those that are not drafts`);
}

export function pictureOf(folder: string, project: string, n: string): Buffer | undefined {
	const path = join(where(folder, project, n), "picture.jpg");
	return existsSync(path) ? readFileSync(path) : undefined;
}

// The draft as written, undefined when there is none; a `draft.json` that is not what arthur meta wrote (a hand edit,
// a broken write) is one line naming the file, never half-read.
export function readDraft(folder: string, project: string, n: string): Draft | undefined {
	const path = join(where(folder, project, n), "draft.json");
	if (!existsSync(path)) return undefined;
	let draft: Draft | undefined;
	try {
		const parsed = JSON.parse(readFileSync(path, "utf8")) as Draft;
		const alt = parsed.alt === undefined || (typeof parsed.alt === "string" && !CONTROL.test(parsed.alt));
		const sound = typeof parsed.text === "string" && alt && Array.isArray(parsed.networks) && parsed.networks.every((each) => NETWORKS.includes(each)) && typeof parsed.states === "object" && parsed.states !== null;
		draft = sound && parsed.networks.every((each) => STATES.includes(parsed.states[each]?.state as never)) ? parsed : undefined;
	} catch {
		draft = undefined;
	}
	if (draft === undefined) throw new Error(`draft ${project}/${n} is broken: ${path} is not what arthur meta wrote; fix or remove it`);
	return draft;
}

// The project's draft numbers, in order; `drafts/<project>/` may not exist yet, and a folder without its `draft.json`
// (one `draft new` claimed and is still writing) is not a draft yet.
export function numbers(folder: string, project: string): string[] {
	const path = join(folder, "drafts", project);
	const entries = existsSync(path) ? readdirSync(path) : [];
	return entries.filter((name) => /^\d{1,6}$/.test(name) && existsSync(join(path, name, "draft.json"))).toSorted((a, b) => Number(a) - Number(b));
}

// `--networks` as given: facebook and instagram, each at most once, at least one; undefined for anything else.
export function parseNetworks(value: string): readonly Network[] | undefined {
	const list = value.split(",") as Network[];
	return list.length > 0 && list.every((one, index) => NETWORKS.includes(one) && list.indexOf(one) === index) ? list : undefined;
}

// Why the picture may not go up, checked before the caption: not a JPEG, or over the smallest limit of the draft's
// networks (10 MB for Facebook, 8 MB for Instagram).
export function badPicture(bytes: Buffer, networks: readonly Network[]): string | undefined {
	if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) return "the picture is not a JPEG (its first bytes are not a JPEG's)";
	const most = networks.includes("instagram") ? 8 : 10;
	return bytes.length > most * MB ? `the picture is ${(bytes.length / MB).toFixed(1)} MB; at most ${most} MB for ${most === 8 ? "Instagram" : "Facebook"}` : undefined;
}

// Why the caption may not go up: over 2200 characters, 30 hashtags or 20 @tags, counted in code points.
export function badText(text: string): string | undefined {
	const length = [...text].length;
	if (length > 2200) return `the text is ${length} characters; at most 2200`;
	const hashtags = text.match(/#[\p{L}\p{N}_]/gu)?.length ?? 0;
	if (hashtags > 30) return `the text has ${hashtags} hashtags; at most 30`;
	const tags = text.match(/@[\p{L}\p{N}_.]/gu)?.length ?? 0;
	return tags > 20 ? `the text has ${tags} @tags; at most 20` : undefined;
}

// Why the alt text may not go up: `--alt` empty, holding a control character, or over 1000 characters, counted in
// code points: the one alt text limit Meta's Graph API docs name (the Instagram container's `alt_text`; the Page
// photo upload's `alt_text_custom` names none).
export function badAlt(alt: string): string | undefined {
	if (alt.trim() === "") return "--alt is empty: write what the picture shows";
	if (CONTROL.test(alt)) return "--alt holds a line break or another control character: write one plain line";
	const length = [...alt].length;
	return length > 1000 ? `the alt text is ${length} characters; at most 1000` : undefined;
}

// The 12 characters of sha256 over the networks, text, alt text (only when the draft has one, so a draft from before
// alt existed keeps its hash), picture bytes and, for a schedule, the UTC time: the owner's yes fits exactly this
// content, and an edit changes it. The appended `alt:<alt>\n` is unambiguous because the alt holds no line break
// (badAlt, readDraft): it is the last newline-free segment, which no text or time can imitate.
export function hashOf(draft: Draft, picture: Buffer | undefined, time?: string): string {
	const hash = createHash("sha256").update(`${draft.networks.join(",")}\n${draft.text}\n${time ?? ""}\n${draft.alt === undefined ? "" : `alt:${draft.alt}\n`}`);
	if (picture !== undefined) hash.update(picture);
	return hash.digest("hex").slice(0, 12);
}
