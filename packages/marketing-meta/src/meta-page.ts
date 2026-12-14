import { call, field, type Instance, text } from "./graph-api.ts";

// A project's piece and the reads of its Page and Instagram account (spec/roadmap.md, entry 122). At use the Page is
// read with `fields=access_token,instagram_business_account`, and one with no linked Instagram account while the
// piece names one, or linked to another, is refused; the answer's own `access_token` joins `instance.hide`.

// A project's piece: its Facebook Page and the Instagram account linked to it, on the instance it names, else the unnamed one.
export type MetaPiece = { readonly instance?: string; readonly page: string; readonly instagram?: string };

// A project of the list, and what its `marketingMeta.project(...)` names; `piece` undefined for a project without one.
export type Project = { readonly name: string; readonly piece: MetaPiece | undefined };

// A project with a piece, its instance resolved: what the doctor requirement checks.
export type Served = { readonly name: string; readonly instance: Instance; readonly piece: MetaPiece };

// The Page as the piece names it (https://developers.facebook.com/docs/graph-api/reference/page/): its name, and the
// linked Instagram account checked against the piece. The answer's own `access_token` goes into `instance.hide`,
// masked `[token]` in every printed and failing line, and is never returned.
export async function readPage(instance: Instance, piece: MetaPiece, project: string): Promise<{ readonly name: string; readonly instagram: string | undefined }> {
	const answer = await call(instance, piece.page, { fields: "name,access_token,instagram_business_account" }, `the Page of ${project}`, "pages_read_engagement");
	const token = field(answer, "access_token");
	if (typeof token === "string" && token !== "" && !instance.hide.includes(token)) instance.hide.push(token);
	const linked = field(field(answer, "instagram_business_account"), "id");
	if (piece.instagram !== undefined) {
		if (typeof linked !== "string") throw new Error(`instance ${instance.label}: Page ${piece.page} has no linked Instagram account, but ${project}'s marketingMeta.project(...) names ${piece.instagram}; link the account in the Page's settings`);
		if (linked !== piece.instagram) throw new Error(`instance ${instance.label}: Page ${piece.page} is linked to Instagram account ${linked}, not ${piece.instagram}, which ${project}'s marketingMeta.project(...) names`);
	}
	return { name: text(field(answer, "name")), instagram: typeof linked === "string" ? linked : undefined };
}

// The Instagram account's username (https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user).
export async function instagramUser(instance: Instance, id: string, project: string): Promise<string> {
	const answer = await call(instance, id, { fields: "username" }, `the Instagram account of ${project}`, "instagram_basic");
	return text(field(answer, "username"));
}

// How many posts the account published through the API in the last 24 hours, out of its quota
// (https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit).
export async function publishingLimit(instance: Instance, id: string, project: string): Promise<{ readonly used: number | undefined; readonly total: number | undefined }> {
	const answer = await call(instance, `${id}/content_publishing_limit`, { fields: "quota_usage,config" }, `the publishing limit of ${project}`, "instagram_content_publish");
	const [entry] = Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : [];
	const [used, total] = [field(entry, "quota_usage"), field(field(entry, "config"), "quota_total")];
	return { used: typeof used === "number" ? used : undefined, total: typeof total === "number" ? total : undefined };
}
