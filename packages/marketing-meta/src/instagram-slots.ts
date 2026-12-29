import type { Host } from "@arthur/core/plugin";
import { holding, settle } from "./draft-sending.ts";
import { type Draft, hashOf, type NetworkState, numbers, pictureOf, readDraft, setState } from "./drafts.ts";
import { instagramPost, instagramRefusal } from "./instagram-post.ts";
import type { Served } from "./meta-page.ts";

// Instagram's slots (spec/roadmap.md, entry 124): Instagram's API has no scheduling, so `schedule` keeps the slot in the
// draft and `arthur run` sweeps every served project's drafts each minute. A due slot's draft is held (draft-sending.ts) and
// marked `publishing` before its first request, so an unschedule at that moment is refused, not raced; the key hash it was
// scheduled with must still be the draft's. A throttle puts it back for the next minute; a slot more than 30 minutes late
// (Arthur down, or throttled that long) becomes `missed`. The project's agent hears of each end (`coordinator-message`,
// routed by `project`), the owner of each one that did not publish (`notice`). docs/commands/meta.md.

const LATE_MS = 30 * 60 * 1000;

// A slot whose time is not a time is due, and then missed.
const due = (host: Host, slot: NetworkState | undefined): slot is NetworkState => slot?.state === "scheduled" && !(host.clock.now().getTime() < Date.parse(slot.at ?? ""));

// One sweep. A draft a live process holds, this one's earlier sweep or a command, is left to it; one that a killed process
// left `publishing`, to either network, becomes `unknown` instead of staying stuck.
export function slotSweeper(host: Host, served: readonly Served[]): () => Promise<void> {
	return async () => {
		for (const each of served)
			for (const n of numbers(host.folder, each.name)) {
				let draft: Draft | undefined;
				try {
					draft = readDraft(host.folder, each.name, n);
				} catch {
					continue; // A broken draft: every verb names it.
				}
				try {
					const stopped = settle(host.folder, each.name, n);
					if (stopped !== undefined) tell(host, each.name, `marketing-meta: ${stopped}`);
					if (due(host, draft?.states.instagram)) await slot(host, each, n);
				} catch (error) {
					const { message, cause } = error as Error;
					if (cause !== "busy") console.error(`marketing-meta: draft ${each.name}/${n}'s Instagram slot: ${message}`);
				}
			}
	};
}

// An end other than published, to the project's agent and to the owner. Its line is the client's or instagram-post's,
// every token and the temporary photo's URL already masked, or the plugin's own.
function tell(host: Host, project: string, text: string): void {
	host.events.emit("coordinator-message", { text, project });
	host.events.emit("notice", { text });
}

function slot(host: Host, { name: project, instance, piece }: Served, n: string): Promise<void> {
	return holding(host.folder, project, n, async (draft) => {
		const kept = draft.states.instagram;
		// Unscheduled, or put off, since the sweep read it.
		if (!due(host, kept)) return;
		const end = (state: NetworkState["state"], line: string) => {
			setState(host.folder, project, n, "instagram", { state, at: kept.at, line });
			const [what, next] =
				state === "missed" ? ["was missed", "publishing it now needs a new yes"] : state === "failed" ? ["failed", "it goes out again only on a new yes"] : ["is unknown", "nothing retries on its own; check arthur meta posts --network instagram before asking again"];
			tell(host, project, `marketing-meta: draft ${project}/${n}'s Instagram slot ${kept.at} ${what}: ${line}; ${next}`);
		};
		if (!(host.clock.now().getTime() <= Date.parse(kept.at ?? "") + LATE_MS)) return end("missed", `more than 30 minutes late${kept.line === undefined ? "" : `, ${kept.line}`}`);
		const picture = pictureOf(host.folder, project, n);
		const why = kept.key === hashOf(draft, picture, kept.at) ? instagramRefusal(piece, project, n, draft, picture) : "the draft changed since the owner's yes";
		if (why !== undefined) return end("failed", why);
		setState(host.folder, project, n, "instagram", { ...kept, state: "publishing" });
		try {
			// instagramRefusal refused a draft without a picture.
			const { id, link } = await instagramPost(instance, piece, project, n, draft, picture as Buffer);
			setState(host.folder, project, n, "instagram", { state: "published", id, ...(link === undefined ? {} : { link }) });
			host.events.emit("coordinator-message", { text: `marketing-meta: draft ${project}/${n}'s Instagram slot ${kept.at} is published: ${link ?? id}`, project });
		} catch (error) {
			const { message, cause } = error as Error;
			// A throttle is tried again each minute until the slot is 30 minutes late.
			if (cause === "throttled") return setState(host.folder, project, n, "instagram", { ...kept, line: message });
			end(cause === "unanswered" ? "unknown" : "failed", message);
		}
	});
}
