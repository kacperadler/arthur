import { call, field, type Instance, mask, text } from "./graph-api.ts";

// A project's piece and the reads of its Page and Instagram account (spec/roadmap.md, entry 122). At use the Page is
// read with `fields=access_token,instagram_business_account`, and one with no linked Instagram account while the
// piece names one, or linked to another, is refused; the answer's own `access_token` joins `instance.hide`.

// The project's ads (entry 125): its ad account, the cap one campaign may spend (in the account's currency), the EU
// transparency names Meta requires (`dsa_payor`, `dsa_beneficiary`), and the optional command that counts sign-ups.
export type AdsPiece = { readonly account: string; readonly capPerCampaign: number; readonly payor: string; readonly beneficiary: string; readonly outcomes?: readonly string[] };

// A project's piece: its Facebook Page and the Instagram account linked to it, on the instance it names, else the unnamed one.
export type MetaPiece = { readonly instance?: string; readonly page: string; readonly instagram?: string; readonly ads?: AdsPiece };

// What is wrong with a piece's `ads`, checked at load as the rest of the piece is; `undefined` when it is sound.
export function checkAds(value: unknown): string | undefined {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return "ads: expected { account, capPerCampaign, payor, beneficiary, outcomes? }";
	const { account, capPerCampaign, payor, beneficiary, outcomes, ...rest } = value as Readonly<Record<string, unknown>>;
	if (Object.keys(rest).length > 0) return `ads.${Object.keys(rest)[0]}: unknown key; keys: account, capPerCampaign, payor, beneficiary, outcomes`;
	if (typeof account !== "string" || !/^act_\d{1,20}$/.test(account)) return "ads.account is not an ad account id: act_ then 1 to 20 digits";
	if (typeof capPerCampaign !== "number" || !Number.isFinite(capPerCampaign) || capPerCampaign <= 0) return "ads.capPerCampaign is not a positive number in the account's currency";
	if (typeof payor !== "string" || payor === "" || typeof beneficiary !== "string" || beneficiary === "") return "ads.payor and ads.beneficiary are Meta's EU transparency names, each a non-empty string";
	if (outcomes !== undefined && (!Array.isArray(outcomes) || outcomes.length === 0 || outcomes.some((word) => typeof word !== "string" || word === ""))) return "ads.outcomes is not a command: a list of at least one non-empty word";
	return undefined;
}

// A project of the list, what its `marketingMeta.project(...)` names, and its checkout (`path`), where a brief and
// its pictures live (entry 126); `piece` undefined for a project without one.
export type Project = { readonly name: string; readonly path?: string; readonly piece: MetaPiece | undefined };

// A project with a piece, its instance resolved: what the doctor requirement checks.
export type Served = { readonly name: string; readonly instance: Instance; readonly piece: MetaPiece };

// The Page as the piece names it (https://developers.facebook.com/docs/graph-api/reference/page/): its name, with
// the linked Instagram account checked against the piece. The answer's own `access_token` goes into `instance.hide`,
// masked `[token]` in every printed and failing line, and is never returned.
export async function readPage(instance: Instance, piece: MetaPiece, project: string): Promise<{ readonly name: string }> {
	const answer = await call(instance, piece.page, { fields: "name,access_token,instagram_business_account" }, `the Page of ${project}`, "pages_read_engagement");
	const token = field(answer, "access_token");
	if (typeof token === "string" && token !== "" && !instance.hide.includes(token)) instance.hide.push(token);
	const linked = field(field(answer, "instagram_business_account"), "id");
	if (piece.instagram !== undefined) {
		if (typeof linked !== "string") throw new Error(`instance ${instance.label}: Page ${piece.page} has no linked Instagram account, but ${project}'s marketingMeta.project(...) names ${piece.instagram}; link the account in the Page's settings`);
		if (linked !== piece.instagram) throw new Error(`instance ${instance.label}: Page ${piece.page} is linked to Instagram account ${mask(instance.hide, text(linked))}, not ${piece.instagram}, which ${project}'s marketingMeta.project(...) names`);
	}
	return { name: mask(instance.hide, text(field(answer, "name"))) };
}

// The Instagram account's username (https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user).
export async function instagramUser(instance: Instance, id: string, project: string): Promise<string> {
	const answer = await call(instance, id, { fields: "username" }, `the Instagram account of ${project}`, "instagram_basic");
	return mask(instance.hide, text(field(answer, "username")));
}

// How many posts the account published through the API in the last 24 hours, out of its quota
// (https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/content_publishing_limit).
export async function publishingLimit(instance: Instance, id: string, project: string): Promise<{ readonly used: number | undefined; readonly total: number | undefined }> {
	const answer = await call(instance, `${id}/content_publishing_limit`, { fields: "quota_usage,config" }, `the publishing limit of ${project}`, "instagram_content_publish");
	const [entry] = Array.isArray(field(answer, "data")) ? (field(answer, "data") as readonly unknown[]) : [];
	const [used, total] = [field(entry, "quota_usage"), field(field(entry, "config"), "quota_total")];
	return { used: typeof used === "number" ? used : undefined, total: typeof total === "number" ? total : undefined };
}
