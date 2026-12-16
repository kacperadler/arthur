import type { Host } from "@arthur/core/plugin";
import { type Draft, hashOf, type NetworkState, numbers, pictureOf, readDraft, writeDraft } from "./drafts.ts";
import { field, type Instance, send, text } from "./graph-api.ts";
import type { MetaPiece } from "./meta-page.ts";

// `arthur meta publish|schedule|unschedule|delete` (spec/roadmap.md, entry 123): Facebook's writes, each only on the owner's recorded decision of kind
// `outside`, in this project's own decision log, whose key names this exact draft, content and time, an unschedule's its post id too (`decision.owner`,
// used once; AR0785); without `--decision` nothing is sent and the command prints the exact line to ask him. A post Meta refuses is recorded `failed` with
// Meta's line; one Meta never answered `unknown`, and nothing retries on its own. Instagram's side comes with entry 124. docs/commands/meta.md.

// Everything one write needs; `n` the draft's number (delete keys a post id instead).
type Write = { readonly host: Host; readonly instance: Instance; readonly piece: MetaPiece; readonly project: string; readonly n: string; readonly draft: Draft; readonly picture: Buffer | undefined; readonly flags: ReadonlyMap<string, string> };
type Done = { readonly code: number; readonly lines: readonly string[] };

// Facebook schedules a post 10 minutes to 30 days ahead (https://developers.facebook.com/docs/pages-api/posts/).
const [SOONEST, LATEST] = [10 * 60 * 1000, 30 * 24 * 60 * 60 * 1000];

// The lines to print and the exit code; a refusal throws one line. The caller checked the verb, words and flags.
export async function writeCommand(host: Host, instance: Instance, piece: MetaPiece, project: string, verb: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	if (verb === "delete") return remove(host, instance, piece, project, words, flags);
	const n = words[0] ?? "";
	if (!/^\d{1,6}$/.test(n)) throw new Error(`${n} is not a draft number; arthur meta drafts lists them`);
	const draft = readDraft(host.folder, project, n);
	if (draft === undefined) throw new Error(`draft ${project}/${n} does not exist; arthur meta drafts lists them`);
	if (!draft.networks.includes("facebook")) throw new Error(`draft ${project}/${n} has no facebook network: Instagram's writes come with roadmap entry 124`);
	const write: Write = { host, instance, piece, project, n, draft, picture: pictureOf(host.folder, project, n), flags };
	if (verb === "unschedule") return unschedule(write);
	const state = draft.states.facebook?.state;
	if (state === "scheduled") throw new Error(`draft ${project}/${n} is scheduled on facebook (${draft.states.facebook?.id}): unschedule it first`);
	if (state === "published") throw new Error(`draft ${project}/${n} is published on facebook (${draft.states.facebook?.id}): delete it, or make a new draft`);
	return verb === "publish" ? going(write) : schedule(write);
}

// Without `--decision` nothing is sent: the exact ask line, exit 1. With one, `decision.owner` says why it may not go on; "" lets it, marking it used.
function gate(host: Host, flags: ReadonlyMap<string, string>, project: string, key: string, use: string): Done | undefined {
	const id = flags.get("--decision");
	if (id === undefined)
		return { code: 1, lines: [`nothing sent: ${key} needs the owner's decision; ask him:`, `arthur decision ask --kind outside --what '${key}' --question '<what he decides>' --option '<the approval>' --project ${project}`, "then run it again with --decision <his answer's id>"] };
	const why = host.call<string>("decision.owner", { id, what: key, kind: "outside", use, project });
	if (why !== "") throw new Error(why);
	return undefined;
}

function record({ host, project, n, draft }: Write, state: NetworkState): void {
	writeDraft(host.folder, project, n, { ...draft, states: { ...draft.states, facebook: state } });
}

// Publish, and schedule once `when` holds the slot: `POST /{page}/photos` with the picture as `source`, the text as
// `message` and the draft's alt text, when it has one, as `alt_text_custom` (a schedule adds `published=false` and
// `scheduled_publish_time`), a text only `POST /{page}/feed`.
async function going(write: Write, when?: { readonly at: number; readonly utc: string }): Promise<Done> {
	const { instance, piece, project, n, draft, picture } = write;
	const verb = when === undefined ? "publish" : "schedule";
	const key = `meta ${verb} ${project}/${n}${when === undefined ? "" : ` ${when.utc}`} ${hashOf(draft, picture, when?.utc)}`;
	const refused = gate(write.host, write.flags, project, key, `meta ${verb} ${project}/${n}`);
	if (refused !== undefined) return refused;
	const form: Record<string, string | Buffer> = { message: draft.text, ...(when === undefined ? {} : { published: "false", scheduled_publish_time: String(when.at) }) };
	if (picture !== undefined) form.source = picture;
	if (picture !== undefined && draft.alt !== undefined) form.alt_text_custom = draft.alt;
	let id: string;
	try {
		const answer = await send(instance, "POST", `${piece.page}/${picture === undefined ? "feed" : "photos"}`, form, `the ${picture === undefined ? "post" : "photo post"} of ${project}/${n}`, "pages_manage_posts");
		id = text(field(answer, "post_id") ?? field(answer, "id"));
	} catch (error) {
		const state = (error as Error).cause === "unanswered" ? ("unknown" as const) : ("failed" as const);
		record(write, { state, line: (error as Error).message });
		const next = state === "unknown" ? "nothing retries on its own; check arthur meta posts before asking again" : "it goes out again only on a new yes";
		throw new Error(`${(error as Error).message}; facebook recorded ${state} on draft ${project}/${n}: ${next}`, { cause: (error as Error).cause });
	}
	const after = draft.networks.includes("instagram") ? ["instagram: stays a draft; its writes come with roadmap entry 124"] : [];
	const link = `https://www.facebook.com/${id}`;
	record(write, when === undefined ? { state: "published", id, link } : { state: "scheduled", id, at: when.utc });
	return { code: 0, lines: [when === undefined ? `facebook: published ${id} ${link}` : `facebook: scheduled ${id} for ${when.utc}`, ...after] };
}

// `--at` checked before any request and before the decision is touched: 10 minutes to 30 days ahead.
async function schedule(write: Write): Promise<Done> {
	const { host, flags } = write;
	const at = flags.get("--at") ?? "";
	const when = instantOf(at, host.clock.timeZone);
	if (when === undefined) throw new Error(`--at ${at}: YYYY-MM-DDTHH:MM in ${host.clock.timeZone} (the config's timeZone), or an ISO time with an offset`);
	const [now, utc] = [host.clock.now().getTime(), `${when.toISOString().slice(0, 16)}Z`];
	if (when.getTime() < now + SOONEST) throw new Error(`--at ${at} (${utc}) is past or under 10 minutes away: Facebook schedules 10 minutes to 30 days ahead`);
	if (when.getTime() > now + LATEST) throw new Error(`--at ${at} (${utc}) is over 30 days away: Facebook schedules 10 minutes to 30 days ahead`);
	return going(write, { at: Math.floor(when.getTime() / 1000), utc });
}

async function unschedule(write: Write): Promise<Done> {
	const { host, flags, instance, project, n, draft, picture } = write;
	const state = draft.states.facebook;
	if (state?.state !== "scheduled" || state.id === undefined) throw new Error(`draft ${project}/${n} is ${state?.state ?? "draft"} on facebook, not scheduled: nothing to unschedule`);
	const refused = gate(host, flags, project, `meta unschedule ${project}/${n} ${state.id} ${hashOf(draft, picture)}`, `meta unschedule ${project}/${n}`);
	if (refused !== undefined) return refused;
	// A failed DELETE leaves the draft scheduled, which is what Meta most likely still holds: arthur meta scheduled shows the truth.
	await send(instance, "DELETE", state.id, {}, `the scheduled post ${state.id} of ${project}/${n}`, "pages_manage_posts");
	record(write, { state: "draft" });
	return { code: 0, lines: [`facebook: unscheduled ${state.id}; draft ${project}/${n} is a draft again`] };
}

// `delete facebook <post id>`, keyed `meta delete <project>/facebook/<post id>`, only a post of the project's own Page (AR0785): a published draft starts over.
async function remove(host: Host, instance: Instance, piece: MetaPiece, project: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	const [network = "", post = ""] = words;
	if (network !== "facebook") throw new Error(`${network} is not a network arthur meta deletes from: facebook (Instagram's writes come with roadmap entry 124)`);
	if (!/^\d{1,30}_\d{1,30}$/.test(post)) throw new Error(`${post} is not a post id (<page id>_<post id>); arthur meta posts lists them`);
	if (!post.startsWith(`${piece.page}_`)) throw new Error(`${post} is not on project ${project}'s Page (${piece.page}_...); arthur meta posts lists them`);
	const key = `meta delete ${project}/facebook/${post}`;
	const refused = gate(host, flags, project, key, key);
	if (refused !== undefined) return refused;
	await send(instance, "DELETE", post, {}, `the post ${post} of ${project}`, "pages_manage_posts");
	for (const n of numbers(host.folder, project)) {
		const draft = readDraft(host.folder, project, n);
		if (draft?.states.facebook?.state === "published" && draft.states.facebook.id === post) writeDraft(host.folder, project, n, { ...draft, states: { ...draft.states, facebook: { state: "draft" } } });
	}
	return { code: 0, lines: [`facebook ${post} deleted`] };
}

// `--at` as an instant: `YYYY-MM-DDTHH:MM` read as a wall clock in `timeZone`, else an ISO time with an explicit
// offset; undefined for anything else. A wall time a DST jump skips lands where the zone's clock next shows it.
function instantOf(at: string, timeZone: string): Date | undefined {
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) {
		const parsed = Date.parse(at);
		return /(Z|[+-]\d{2}:?\d{2})$/.test(at) && !Number.isNaN(parsed) ? new Date(parsed) : undefined;
	}
	const target = Date.parse(`${at}:00Z`);
	// V8 rolls an impossible day (February 30) over into March: only a date that reads back as written counts.
	if (Number.isNaN(target) || new Date(target).toISOString().slice(0, 16) !== at) return undefined;
	// The instant whose wall clock shows `at`: the zone's offset at a first guess, then corrected once.
	const guess = target - (wall(target, timeZone) - target);
	return new Date(target - (wall(guess, timeZone) - guess));
}

// The wall clock of `timeZone` at `at`, written as if it were UTC: its difference to `at` is the zone's offset then.
function wall(at: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(at));
	const of = (type: string) => Number(parts.find((part) => part.type === type)?.value);
	return Date.UTC(of("year"), of("month") - 1, of("day"), of("hour") % 24, of("minute"), of("second"));
}
