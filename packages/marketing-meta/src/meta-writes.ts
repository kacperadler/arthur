import type { Host } from "@arthur/core/plugin";
import { type Draft, hashOf, lockDraft, type Network, type NetworkState, pictureOf, readDraft, setState, writeDraft } from "./drafts.ts";
import { field, type Instance, mask, send, text } from "./graph-api.ts";
import { instagramPost, instagramRefusal } from "./instagram-post.ts";
import { instantOf } from "./meta-at.ts";
import { postOf, scheduledPostOf } from "./meta-post.ts";
import type { MetaPiece } from "./meta-page.ts";

// `arthur meta publish|schedule|unschedule` (spec/roadmap.md, entries 123 and 124): the writes of a draft to Facebook and Instagram, each only on the
// owner's recorded decision of kind `outside`, in this project's own decision log, whose key names this exact draft, content and time, an unschedule's
// post or kept photo id too (`decision.owner`, used once; AR0785, AR0802); without `--decision` nothing is sent and the command prints the exact line to
// ask him. One yes sends each network of the draft not yet published. A post Meta refuses is recorded `failed` with Meta's line; one Meta never answered
// `unknown`, and nothing retries on its own. Instagram has no scheduling: its slot is kept in the draft and `arthur run` publishes it
// (instagram-slots.ts). docs/commands/meta.md.

// Everything one write needs; `n` the draft's number.
type Write = { readonly host: Host; readonly instance: Instance; readonly piece: MetaPiece; readonly project: string; readonly n: string; readonly draft: Draft; readonly picture: Buffer | undefined; readonly flags: ReadonlyMap<string, string> };
export type Done = { readonly code: number; readonly lines: readonly string[] };

// Facebook schedules a post 10 minutes to 30 days ahead (https://developers.facebook.com/docs/pages-api/posts/); an Instagram slot keeps the same window.
const [SOONEST, LATEST] = [10 * 60 * 1000, 30 * 24 * 60 * 60 * 1000];

// The slot `arthur run` is sending: no command changes it meanwhile, so an unschedule at that moment is refused, not raced.
const sending = (project: string, n: string, state: NetworkState) => `draft ${project}/${n} is publishing on instagram now, its slot ${state.at}: arthur meta drafts shows how it ended`;

// The lines to print and the exit code; a refusal throws one line. The caller checked the verb, words and flags.
export async function writeCommand(host: Host, instance: Instance, piece: MetaPiece, project: string, verb: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	const n = words[0] ?? "";
	if (!/^\d{1,6}$/.test(n)) throw new Error(`${n} is not a draft number; arthur meta drafts lists them`);
	const draft = readDraft(host.folder, project, n);
	if (draft === undefined) throw new Error(`draft ${project}/${n} does not exist; arthur meta drafts lists them`);
	const write: Write = { host, instance, piece, project, n, draft, picture: pictureOf(host.folder, project, n), flags };
	if (verb === "unschedule") return unschedule(write);
	for (const network of draft.networks) {
		const state = draft.states[network];
		if (state?.state === "publishing") throw new Error(sending(project, n, state));
		const named = network === "facebook" ? state?.id : state?.at;
		if (state?.state === "scheduled") throw new Error((network === "facebook" && state.id !== undefined ? live(host, project, n, state) : undefined) ?? `draft ${project}/${n} is scheduled on ${network} (${named}): unschedule it first`);
	}
	// A new yes sends only the networks still to go: one published already stays as it is.
	const going = draft.networks.filter((network) => draft.states[network]?.state !== "published");
	if (going.length === 0) throw new Error(`draft ${project}/${n} is published on ${draft.networks.map((network) => `${network} (${draft.states[network]?.id})`).join(" and ")}: delete it, or make a new draft`);
	const refused = going.includes("instagram") ? instagramRefusal(piece, project, n, draft, write.picture) : undefined;
	if (refused !== undefined) throw new Error(refused);
	return verb === "publish" ? post(write, going) : schedule(write, going);
}

// Without `--decision` nothing is sent: the exact ask line, exit 1, `note` what the owner must know beside the question.
// With one, `decision.owner` says why it may not go on; "" lets it, marking it used.
export function gate(host: Host, flags: ReadonlyMap<string, string>, project: string, key: string, use: string, note = ""): Done | undefined {
	const id = flags.get("--decision");
	if (id === undefined)
		return { code: 1, lines: [`nothing sent: ${key} needs the owner's decision; ask him:`, `arthur decision ask --kind outside --what '${key}' --question '<what he decides>${note === "" ? "" : ` (${note})`}' --option '<the approval>' --project ${project}`, "then run it again with --decision <his answer's id>"] };
	const why = host.call<string>("decision.owner", { id, what: key, kind: "outside", use, project });
	if (why !== "") throw new Error(why);
	return undefined;
}

// A write Meta refused, recorded `failed` with Meta's line, or `unknown` when Meta never answered; the error to print.
function failure({ host, project, n }: Write, network: Network, error: unknown): Error {
	const { message, cause } = error as Error;
	const state = cause === "unanswered" ? ("unknown" as const) : ("failed" as const);
	setState(host.folder, project, n, network, { state, line: message });
	const next = state === "unknown" ? "nothing retries on its own; check arthur meta posts before asking again" : "it goes out again only on a new yes";
	return new Error(`${message}; ${network} recorded ${state} on draft ${project}/${n}: ${next}`, { cause });
}

// Publish, and schedule once `when` holds the slot, of each network in `networks`, on one key and one yes: Facebook
// first, then Instagram, whose slot a schedule only saves, with the key hash the timer checks before it publishes.
// An Instagram failure after Facebook went is a line beside Facebook's, exit 1; alone it is a refusal.
async function post(write: Write, networks: readonly Network[], when?: { readonly at: number; readonly utc: string }): Promise<Done> {
	const { host, instance, piece, project, n, draft, picture } = write;
	const verb = when === undefined ? "publish" : "schedule";
	const hash = hashOf(draft, picture, when?.utc);
	const refused = gate(host, write.flags, project, `meta ${verb} ${project}/${n}${when === undefined ? "" : ` ${when.utc}`} ${hash}`, `meta ${verb} ${project}/${n}`);
	if (refused !== undefined) return refused;
	const lines = networks.includes("facebook") ? [await facebook(write, when)] : [];
	if (!networks.includes("instagram")) return { code: 0, lines };
	if (when !== undefined) {
		setState(host.folder, project, n, "instagram", { state: "scheduled", at: when.utc, key: hash });
		return { code: 0, lines: [...lines, `instagram: scheduled for ${when.utc}; arthur run publishes it then`] };
	}
	try {
		// instagramRefusal refused a draft without a picture before the decision.
		const { id, link } = await instagramPost(instance, piece, project, n, draft, picture as Buffer);
		setState(host.folder, project, n, "instagram", { state: "published", id, ...(link === undefined ? {} : { link }) });
		return { code: 0, lines: [...lines, `instagram: published ${id}${link === undefined ? "" : ` ${link}`}`] };
	} catch (error) {
		const said = failure(write, "instagram", error);
		if (lines.length === 0) throw said;
		return { code: 1, lines: [...lines, said.message] };
	}
}

// `POST /{page}/photos` with the picture as `source`, the text as `message` and the draft's alt text, when it has one,
// as `alt_text_custom` (a schedule adds `published=false` and `scheduled_publish_time`), a text only `POST /{page}/feed`.
async function facebook(write: Write, when?: { readonly at: number; readonly utc: string }): Promise<string> {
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

// `--at` checked before any request and before the decision is touched: 10 minutes to 30 days ahead.
async function schedule(write: Write, networks: readonly Network[]): Promise<Done> {
	const { host, flags } = write;
	const at = flags.get("--at") ?? "";
	const when = instantOf(at, host.clock.timeZone);
	if (when === undefined) throw new Error(`--at ${at}: YYYY-MM-DDTHH:MM in ${host.clock.timeZone} (the config's timeZone), or an ISO time with an offset`);
	const [now, utc] = [host.clock.now().getTime(), `${when.toISOString().slice(0, 16)}Z`];
	if (when.getTime() < now + SOONEST) throw new Error(`--at ${at} (${utc}) is past or under 10 minutes away: Facebook schedules 10 minutes to 30 days ahead`);
	if (when.getTime() > now + LATEST) throw new Error(`--at ${at} (${utc}) is over 30 days away: Facebook schedules 10 minutes to 30 days ahead`);
	return post(write, networks, { at: Math.floor(when.getTime() / 1000), utc });
}

// Whether the scheduled post already went live: Facebook publishes on its own at the slot, so from `at` on the id is a public
// post, which only the documented delete, on its own yes, removes (AR0794). An `at` a hand edit broke proves nothing: refused too.
function live(host: Host, project: string, n: string, state: NetworkState): string | undefined {
	const slot = Date.parse(state.at ?? "");
	if (Number.isNaN(slot)) return `draft ${project}/${n}'s facebook at (${state.at}) is not a time, so the slot cannot be checked: arthur meta scheduled shows what Facebook holds`;
	if (slot > host.clock.now().getTime()) return undefined;
	const post = state.id?.includes("_") === true ? state.id : `<page id>_<post id> (arthur meta posts lists it; photo ${state.id})`;
	return `draft ${project}/${n}'s scheduled facebook post went live at ${state.at}: arthur meta delete facebook ${post} removes it from the Page`;
}

// Facebook's scheduled post deleted, Instagram's slot dropped from the draft under its lock, on one yes; a slot `arthur run`
// took meanwhile is left to it.
async function unschedule(write: Write): Promise<Done> {
	const { host, flags, instance, piece, project, n, draft, picture } = write;
	const [facebook, instagram] = [draft.states.facebook, draft.states.instagram];
	if (instagram?.state === "publishing") throw new Error(sending(project, n, instagram));
	const fb = facebook?.state === "scheduled" && facebook.id !== undefined ? facebook : undefined;
	const slot = instagram?.state === "scheduled" ? instagram.at : undefined;
	if (fb === undefined && slot === undefined) throw new Error(`draft ${project}/${n} is ${draft.networks.map((network) => `${draft.states[network]?.state} on ${network}`).join(" and ")}, not scheduled: nothing to unschedule`);
	if (fb?.id !== undefined) {
		// Before the decision and before any request: `<project Page id>_<digits>`, what delete accepts (AR0785), or the bare photo
		// id a scheduled photo kept (AR0802), only ever looked up among the Page's own scheduled posts; and only while the slot
		// is ahead: from the slot on, DELETE would remove a live public post (AR0794).
		const tail = fb.id.startsWith(`${piece.page}_`) ? fb.id.slice(piece.page.length + 1) : fb.id;
		if (!/^\d{1,30}$/.test(tail)) throw new Error(`draft ${project}/${n}'s facebook id (${fb.id}) is not on project ${project}'s Page (${piece.page}_...); arthur meta scheduled shows what Facebook holds`);
		const gone = live(host, project, n, fb);
		if (gone !== undefined) throw new Error(gone);
	}
	const refused = gate(host, flags, project, `meta unschedule ${project}/${n}${fb === undefined ? "" : ` ${fb.id}`} ${hashOf(draft, picture)}`, `meta unschedule ${project}/${n}`);
	if (refused !== undefined) return refused;
	const done: string[] = [];
	if (fb?.id !== undefined) {
		// A post Meta holds no more (deleted meanwhile) leaves nothing to delete: the draft is a draft again, nothing sent.
		// A failed DELETE leaves the draft scheduled, which is what Meta most likely still holds: arthur meta scheduled shows the truth.
		const post = await postOf(instance, piece, project, fb.id);
		if (post !== undefined) await send(instance, "DELETE", post, {}, `the scheduled post ${post} of ${project}/${n}`, "pages_manage_posts");
		setState(host.folder, project, n, "facebook", { state: "draft" });
		done.push(post === undefined ? `facebook: ${fb.id} is no longer scheduled on Meta, nothing deleted` : `facebook: unscheduled ${post}`);
	}
	if (slot !== undefined) {
		const taken = lockDraft(host.folder, project, n, () => {
			const kept = readDraft(host.folder, project, n);
			if (kept?.states.instagram?.state !== "scheduled") return kept?.states.instagram?.state ?? "gone";
			writeDraft(host.folder, project, n, { ...kept, states: { ...kept.states, instagram: { state: "draft" } } });
			return undefined;
		});
		if (taken !== undefined) return { code: 1, lines: [...done, `instagram: arthur run took the slot ${slot} first, and it is ${taken} now: arthur meta drafts shows how it ended`] };
		done.push(`instagram: unscheduled the slot ${slot}`);
	}
	return { code: 0, lines: [`${done.join("; ")}; draft ${project}/${n} is a draft again`] };
}
