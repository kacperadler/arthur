import type { Host } from "@arthur/core/plugin";
import { type Draft, hashOf, lockDraft, type NetworkState, numbers, pictureOf, readDraft, setState, writeDraft } from "./drafts.ts";
import { instagramPost, instagramRefusal } from "./instagram-post.ts";
import type { Served } from "./meta-page.ts";

// Instagram's slots (spec/roadmap.md, entry 124): Instagram's API has no scheduling, so `schedule` keeps the slot in the
// draft and `arthur run` sweeps every served project's drafts each minute. A due slot is taken under the draft's lock and
// marked `publishing` before its first request, so an unschedule at that moment is refused, not raced; the key hash it was
// scheduled with must still be the draft's. A throttle puts it back for the next minute; a slot more than 30 minutes late
// (Arthur down, or throttled that long) becomes `missed`. The project's agent hears of each end (`coordinator-message`,
// routed by `project`), the owner of each one that did not publish (`notice`). docs/commands/meta.md.

const LATE_MS = 30 * 60 * 1000;

// One sweep; the slots this process is sending are kept, so a `publishing` slot it is not sending (a crash, a restart
// while it was sent) becomes `unknown` instead of staying stuck.
export function slotSweeper(host: Host, served: readonly Served[]): () => Promise<void> {
	const sending = new Set<string>();
	return async () => {
		for (const each of served)
			for (const n of numbers(host.folder, each.name)) {
				let state: string | undefined;
				try {
					state = readDraft(host.folder, each.name, n)?.states.instagram?.state;
				} catch {
					continue; // A broken draft: every verb names it.
				}
				const key = `${each.name}/${n}`;
				if (state !== "scheduled" && (state !== "publishing" || sending.has(key))) continue;
				sending.add(key);
				await slot(host, each, n).catch((error: Error) => console.error(`marketing-meta: draft ${key}'s Instagram slot: ${error.message}`)).finally(() => sending.delete(key));
			}
	};
}

async function slot(host: Host, { name: project, instance, piece }: Served, n: string): Promise<void> {
	// An end other than published, to the project's agent and to the owner, every token and the photo's URL masked.
	const tell = ({ state, at, line }: NetworkState) => {
		const [what, next] =
			state === "missed" ? ["was missed", "publishing it now needs a new yes"] : state === "failed" ? ["failed", "it goes out again only on a new yes"] : ["is unknown", "nothing retries on its own; check arthur meta posts --network instagram before asking again"];
		const said = instance.hide.reduce((kept, secret) => (secret === "" ? kept : kept.replaceAll(secret, "[token]")), `marketing-meta: draft ${project}/${n}'s Instagram slot ${at} ${what}: ${line}; ${next}`);
		host.events.emit("coordinator-message", { text: said, project });
		host.events.emit("notice", { text: said });
	};
	const now = host.clock.now().getTime();
	// Under the draft's lock: the end it was settled with, without a request, or the slot to send with its draft and picture.
	type Taken = { readonly ended: NetworkState } | { readonly slot: NetworkState; readonly draft: Draft; readonly picture: Buffer };
	const taken = lockDraft(host.folder, project, n, (): Taken | undefined => {
		const draft = readDraft(host.folder, project, n);
		const kept = draft?.states.instagram;
		if (draft === undefined || kept === undefined) return undefined;
		const end = (state: NetworkState) => (writeDraft(host.folder, project, n, { ...draft, states: { ...draft.states, instagram: state } }), state);
		if (kept.state === "publishing") return { ended: end({ state: "unknown", at: kept.at, line: "Arthur stopped while it was publishing it" }) };
		const at = Date.parse(kept.at ?? "");
		if (kept.state !== "scheduled" || now < at) return undefined;
		if (!(now <= at + LATE_MS)) return { ended: end({ state: "missed", at: kept.at, line: `more than 30 minutes late${kept.line === undefined ? "" : `, ${kept.line}`}` }) };
		const picture = pictureOf(host.folder, project, n);
		const why = kept.key === hashOf(draft, picture, kept.at) ? instagramRefusal(piece, project, n, draft, picture) : "the draft changed since the owner's yes";
		if (why !== undefined) return { ended: end({ state: "failed", at: kept.at, line: why }) };
		// instagramRefusal refused a draft without a picture.
		return { slot: end({ ...kept, state: "publishing" }), draft, picture: picture as Buffer };
	});
	if (taken === undefined) return;
	if ("ended" in taken) return tell(taken.ended);
	const at = taken.slot.at;
	try {
		const { id, link } = await instagramPost(instance, piece, project, n, taken.draft, taken.picture);
		setState(host.folder, project, n, "instagram", { state: "published", id, ...(link === undefined ? {} : { link }) });
		host.events.emit("coordinator-message", { text: `marketing-meta: draft ${project}/${n}'s Instagram slot ${at} is published: ${link ?? id}`, project });
	} catch (error) {
		const { message, cause } = error as Error;
		// A throttle is tried again each minute until the slot is 30 minutes late.
		if (cause === "throttled") return setState(host.folder, project, n, "instagram", { ...taken.slot, state: "scheduled", line: message });
		const ended: NetworkState = { state: cause === "unanswered" ? "unknown" : "failed", at, line: message };
		setState(host.folder, project, n, "instagram", ended);
		tell(ended);
	}
}
