import type { Host } from "@arthur/core/plugin";
import { keptReel, numbers, readDraft, setState } from "./drafts.ts";
import { holding } from "./draft-sending.ts";
import { field, type Instance, send } from "./graph-api.ts";
import { mediaNode } from "./instagram-post.ts";
import type { MetaPiece } from "./meta-page.ts";
import { photosOf } from "./meta-post.ts";
import { ownReel } from "./meta-reel.ts";
import { type Done, gate } from "./meta-writes.ts";

// `arthur meta delete facebook|instagram <post id>` (spec/roadmap.md, entries 123, 124 and 133), keyed `meta delete <project>/<network>/<post id>`, only a post
// of the project's own Page or account (AR0785): a Facebook id is `<page id>_<post id>`, checked before the decision and any request, or the video id Meta gave a
// reel of the project, whose video's Page is read first; an Instagram post's owner is read first. A draft that published or scheduled that post starts over (AR0794),
// a reel draft left `failed` or `unknown` with it too, and one that kept the bare photo id of a scheduled photo (AR0802): the post's photos are read before it goes,
// only when a draft holds such an id. docs/commands/meta.md.
export async function deleteCommand(host: Host, instance: Instance, piece: MetaPiece, project: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	const [network = "", post = ""] = words;
	if (network !== "facebook" && network !== "instagram") throw new Error(`${network} is not a network arthur meta deletes from: facebook or instagram`);
	if (network === "instagram" && piece.instagram === undefined) throw new Error(`project ${project} names no instagram in its marketingMeta.project(...); its Facebook Page alone`);
	if (network === "instagram" && !/^\d{1,30}$/.test(post)) throw new Error(`${post} is not an Instagram post id (1 to 30 digits); arthur meta posts --network instagram lists them`);
	const draftOf = (n: string) => readDraft(host.folder, project, n);
	// The id a draft's post on `network` has: a reel's in every state, since Meta gave it; a post's only once published or scheduled.
	const held = (n: string) => {
		const draft = draftOf(n);
		const state = draft?.states[network];
		return draft?.kind === "reel" || state?.state === "published" || state?.state === "scheduled" ? state?.id : undefined;
	};
	const reel = network === "facebook" && /^\d{1,30}$/.test(post) && (keptReel(host.folder, project, post) || numbers(host.folder, project).some((n) => draftOf(n)?.kind === "reel" && held(n) === post));
	if (network === "facebook" && !reel && !/^\d{1,30}_\d{1,30}$/.test(post)) throw new Error(`${post} is not a post id (<page id>_<post id>); arthur meta posts lists them`);
	if (network === "facebook" && !reel && !post.startsWith(`${piece.page}_`)) throw new Error(`${post} is not on project ${project}'s Page (${piece.page}_...); arthur meta posts lists them`);
	// A draft that holds the post and is being sent now is left to that send: what it records last would call the deleted post live.
	for (const n of numbers(host.folder, project)) if (held(n) === post) await holding(host.folder, project, n, () => {});
	const key = `meta delete ${project}/${network}/${post}`;
	const refused = gate(host, flags, project, key, key);
	if (refused !== undefined) return refused;
	const owner = network === "instagram" ? field(field(await mediaNode(instance, post, project), "owner"), "id") : piece.instagram;
	if (owner !== piece.instagram) throw new Error(`${post} is not a post of project ${project}'s Instagram account (${piece.instagram}); arthur meta posts --network instagram lists them`);
	const [what, permission] = network === "instagram" ? ["Instagram post", "instagram_manage_contents"] : [reel ? "reel" : "post", "pages_manage_posts"];
	// A reel Meta holds no more leaves nothing to delete: its draft starts over all the same.
	const gone = reel && !(await ownReel(instance, piece, project, post));
	const bare = network === "facebook" && !reel && numbers(host.folder, project).some((n) => draftOf(n)?.kind !== "reel" && /^\d+$/.test(held(n) ?? ""));
	const ids = bare ? [post, ...(await photosOf(instance, post, project))] : [post];
	if (!gone) await send(instance, "DELETE", post, {}, `the ${what} ${post} of ${project}`, permission);
	for (const n of numbers(host.folder, project)) if (ids.includes(held(n) ?? "")) setState(host.folder, project, n, network, { state: "draft" });
	return { code: 0, lines: [gone ? `${network} ${post} is no longer on Meta, nothing deleted` : `${network} ${post} deleted`] };
}
