import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type AdSet, type Brief, type BriefAd, most } from "./ads-brief.ts";
import { claim, refuseTaken } from "./ads-names.ts";
import { adsView, call, field, type Instance, send, text } from "./graph-api.ts";
import { adsOf, amount, MINOR, readAccount } from "./meta-ads.ts";
import type { MetaPiece } from "./meta-page.ts";

// A campaign's record and `arthur meta ads create` (spec/roadmap.md, entry 126): every object is created PAUSED, the
// campaign carrying spend_cap, and each id goes into .arthur/marketing-meta/ads/<project>/<campaign>/campaign.json
// the moment Meta returns it. A creation cut short is picked up by the next ads create of the same brief, unless a
// campaign, ad set or ad was posted and no id came back: it may exist, so that create sends nothing and says so. A
// brief changed once creation began is refused too; the way out of both is discard and create again. docs/commands/meta.md.

export type Ids = { campaign?: string; readonly adSets: Record<string, string>; readonly images: Record<string, string>; readonly creatives: Record<string, string>; readonly ads: Record<string, string> };
// `hash` is the brief file's, as readBrief computes it; `state` is `creating` until the last ad exists, `ended` after `ads end`, for good; `names`
// the ad names it holds (ads-names.ts); `asked` the campaign, ad set or ad posted with no id back yet; `sent` the ids a start sent ACTIVE.
export type Kept = { readonly brief: string; readonly hash: string; state: "creating" | "paused" | "started" | "ended"; readonly ids: Ids; names?: readonly string[]; asked?: string; sent?: readonly string[] };

export const whereCampaign = (folder: string, project: string, name: string): string => join(folder, "ads", project, name);

// The line for a record holding `asked`. Discard deletes a campaign with its ad sets and ads, but not one whose id never came.
export function lost(kept: Kept, project: string, name: string): string {
	const stray = kept.ids.campaign === undefined ? `delete the campaign ${name} in Ads Manager if it is there, then ` : "";
	return `campaign ${project}/${name}: no answer of Meta to the creation of ${kept.asked} is recorded, so it may exist: ${stray}arthur meta ads discard ${name}, then create again`;
}

// Written whole under a temporary name and renamed, so a reader never sees half a record.
export function writeKept(folder: string, project: string, name: string, kept: Kept): void {
	const place = whereCampaign(folder, project, name);
	mkdirSync(place, { recursive: true });
	const temporary = join(place, `.campaign.json.${process.pid}`);
	writeFileSync(temporary, `${JSON.stringify(kept, null, "\t")}\n`);
	renameSync(temporary, join(place, "campaign.json"));
}

// The record as written, undefined when there is none; one that is not what arthur meta wrote is one line, never half-read.
export function readKept(folder: string, project: string, name: string): Kept | undefined {
	const path = join(whereCampaign(folder, project, name), "campaign.json");
	let kept: Kept | undefined;
	try {
		const parsed = JSON.parse(readFileSync(path, "utf8")) as Kept;
		const maps = [parsed.ids?.adSets, parsed.ids?.images, parsed.ids?.creatives, parsed.ids?.ads];
		kept = typeof parsed.brief === "string" && typeof parsed.hash === "string" && ["creating", "paused", "started", "ended"].includes(parsed.state) && maps.every((map) => typeof map === "object" && map !== null) && (parsed.names === undefined || Array.isArray(parsed.names)) && (parsed.asked === undefined || typeof parsed.asked === "string") && (parsed.sent === undefined || Array.isArray(parsed.sent)) ? parsed : undefined;
	} catch (error) {
		// Anything else that throws (a hand edit, a broken write) left `kept` unassigned, the broken-record line below.
		if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
	}
	if (kept === undefined) throw new Error(`campaign ${project}/${name} has a broken record: ${path} is not what arthur meta wrote; fix or remove it`);
	return kept;
}

// The state written over the record as it is now, so an ad another command added meanwhile is kept.
export function setState(folder: string, project: string, name: string, kept: Kept, state: Kept["state"]): void {
	writeKept(folder, project, name, { ...(readKept(folder, project, name) ?? kept), state });
}

// The spend_cap Meta holds for the campaign, set from capPerCampaign when it was created, in minor units; 0: none.
export async function spendCap(view: Instance, kept: Kept, which: string): Promise<number> {
	return Number(field(await call(view, kept.ids.campaign ?? "", { fields: "spend_cap" }, `campaign ${which}`, "ads_read"), "spend_cap") ?? 0);
}

// What a campaign's money is judged by: the lower of the piece's cap and Meta's spend_cap (`held`, 0: none), `meta` when it is Meta's, and its name in a message.
export function lowerLimit(cap: number, held: number, money: (units: number) => string): { readonly units: number; readonly meta: boolean; readonly named: string } {
	const meta = held > 0 && held < cap;
	const units = meta ? held : cap;
	return { units, meta, named: meta ? `the ${money(units)} Meta stops it at (spend_cap, set when the campaign was created)` : `its cap of ${money(units)} (capPerCampaign)` };
}

// Meta's targeting of one ad set: the ages, the places and interests by their ids, and the placements, unless "auto"
// leaves them to Meta (https://developers.facebook.com/documentation/ads-commerce/marketing-api/audiences/reference/basic-targeting).
export function targetingOf(set: AdSet): Readonly<Record<string, unknown>> {
	const { countries, cities } = set.places;
	const spots = set.placements === "auto" ? [] : set.placements.map((spot) => spot.split(":") as [string, string]);
	const platforms = [...new Set(spots.map(([platform]) => platform))];
	return {
		age_min: set.age[0],
		age_max: set.age[1],
		geo_locations: { ...(countries === undefined ? {} : { countries }), ...(cities === undefined ? {} : { cities: cities.map(({ key }) => ({ key })) }) },
		...(set.interests === undefined ? {} : { interests: set.interests }),
		...(spots.length === 0 ? {} : { publisher_platforms: platforms, ...Object.fromEntries(platforms.map((platform) => [`${platform}_positions`, spots.filter(([at]) => at === platform).map(([, position]) => position)])) }),
	};
}

// The money, checked before anything is created (the AR0773 plan, Money); a refusal names the amounts, never the token.
export function checkMoney(brief: Brief, account: unknown, cap: number, currency: string, project: string): void {
	const minor = MINOR[currency] ?? 100;
	const spend = most(brief);
	if (spend > cap) throw new Error(`the campaign can spend ${spend} ${currency} (its ad sets' budgets over ${brief.days} days), over ${project}'s cap of ${cap} ${currency} per campaign (capPerCampaign)`);
	// A minimum Meta leaves out compares as NaN, which refuses nothing: only a limit Meta states can refuse.
	const minCap = Number(field(account, "min_campaign_group_spend_cap"));
	if (cap * minor < minCap) throw new Error(`the cap ${cap} ${currency} (capPerCampaign) is below Meta's minimum campaign spend cap, ${amount(minCap, currency)} (min_campaign_group_spend_cap)`);
	const minDaily = Number(field(account, "min_daily_budget"));
	for (const set of brief.adSets) {
		const share = Math.round((set.budget.daily ?? (set.budget.total as number) / brief.days) * minor);
		if (share < minDaily) throw new Error(`ad set ${set.name}'s daily share, ${amount(share, currency)}, is below the account's minimum of ${amount(minDaily, currency)} a day (min_daily_budget)`);
	}
}

// The creative's UTM tags, set by the plugin itself so the project's own count always matches the ads.
export const tags = (campaign: string, ad: string): string => `utm_source=meta&utm_medium=paid&utm_campaign=${campaign}&utm_content=${ad}`;

type Made = (edge: string, form: Readonly<Record<string, string | Buffer>>, what: string) => Promise<string>;

// One object made under the ad account, answered with its id; an answer without one tells nothing of the object, as one that never came.
export const maker = (view: Instance, account: string): Made => async (edge, form, what) => {
	const id = text(field(await send(view, "POST", `${account}/${edge}`, form, what, "ads_management"), "id"));
	if (id === "" || id === "unknown") throw new Error(`instance ${view.label}: the answer for ${what} has no id`, { cause: "unanswered" });
	return id;
};

// POST /act_<id>/adimages takes the JPEG as base64 `bytes` and answers its `hash`, which the creatives name.
export async function upload(view: Instance, account: string, bytes: Buffer, what: string): Promise<string> {
	const answer = await send(view, "POST", `${account}/adimages`, { bytes: bytes.toString("base64") }, what, "ads_management");
	return text(field(field(field(answer, "images"), "bytes"), "hash"));
}

// An ad creative's form: the Page, its Instagram account, the link data with the picture's hash, and the UTM tags.
export function creativeForm(piece: MetaPiece, campaign: string, ad: Omit<BriefAd, "adSet" | "picture">, image: string): Readonly<Record<string, string>> {
	const link = { message: ad.text, link: ad.link, ...(ad.headline === undefined ? {} : { name: ad.headline }), image_hash: image, ...(ad.button === undefined ? {} : { call_to_action: { type: ad.button } }) };
	const spec = { page_id: piece.page, ...(piece.instagram === undefined ? {} : { instagram_user_id: piece.instagram }), link_data: link };
	return { name: ad.name, object_story_spec: JSON.stringify(spec), url_tags: tags(campaign, ad.name) };
}

// `arthur meta ads create <brief path>`: the brief and the money checked, then the campaign, its ad sets, pictures,
// creatives and ads created in that order, every one PAUSED; nothing here or in the record ever starts delivery.
// The caller holds the campaign's lock (ads-lock.ts) from before the record is read here.
export async function create(folder: string, instance: Instance, piece: MetaPiece, project: string, path: string, brief: Brief): Promise<string[]> {
	const ads = adsOf(instance, piece, project);
	const before = readKept(folder, project, brief.name);
	// Before anything is asked of Meta, and before the brief's hash: that refusal would not name a stray campaign.
	if (before?.asked !== undefined) throw new Error(lost(before, project, brief.name));
	const kept = before ?? { brief: path, hash: brief.hash, state: "creating" as const, ids: { adSets: {}, images: {}, creatives: {}, ads: {} } };
	if (kept.state === "started" || kept.state === "ended") throw new Error(`campaign ${project}/${brief.name} was started already; a new campaign needs a new name`);
	if (kept.hash !== brief.hash) throw new Error(`the brief changed after creation began: arthur meta ads discard ${brief.name}, then create again`);
	if (kept.state === "paused") return [`campaign ${project}/${brief.name} is created already, every object paused; arthur meta ads show ${brief.name} prints it`];
	const names = brief.ads.map((ad) => ad.name);
	// Before anything is asked of Meta; a campaign begun already goes on.
	if (before === undefined) refuseTaken(folder, project, brief.name, names);
	const account = await readAccount(instance, ads.account, project);
	const currency = text(field(account, "currency"));
	checkMoney(brief, account, ads.capPerCampaign, currency, project);
	const view = adsView(instance);
	const made = maker(view, ads.account);
	const minor = (value: number) => String(Math.round(value * (MINOR[currency] ?? 100)));
	const keep = () => writeKept(folder, project, brief.name, kept);
	// Recorded before the POST; Meta's answer takes it away, an id (written by the caller's keep) or a refusal.
	const ask = async (what: string, edge: string, form: Readonly<Record<string, string>>, said: string): Promise<string> => {
		kept.asked = what;
		keep();
		const id = await made(edge, form, said).catch((error: Error) => {
			if (error.cause !== "unanswered") {
				delete kept.asked;
				keep();
			}
			throw error;
		});
		delete kept.asked;
		return id;
	};
	kept.names = names;
	if (before === undefined) claim(folder, project, brief.name, kept, names);
	else keep();
	if (kept.ids.campaign === undefined) {
		// Meta requires it since v24 when the budgets are the ad sets' (AR0813); false: each spends exactly its own budget.
		kept.ids.campaign = await ask("the campaign", "campaigns", { name: brief.name, objective: brief.objective, special_ad_categories: JSON.stringify(brief.special), status: "PAUSED", spend_cap: minor(ads.capPerCampaign), is_adset_budget_sharing_enabled: "false" }, `the campaign ${project}/${brief.name}`);
		keep();
	}
	for (const set of brief.adSets.filter((set) => !Object.hasOwn(kept.ids.adSets, set.name))) {
		// readBrief held the budget to exactly one of the two, so `daily` is a number when `total` is not.
		const budget: Readonly<Record<string, string>> = set.budget.total === undefined ? { daily_budget: minor(set.budget.daily as number) } : { lifetime_budget: minor(set.budget.total) };
		kept.ids.adSets[set.name] = await ask(
			`ad set ${set.name}`,
			"adsets",
			{ name: set.name, campaign_id: kept.ids.campaign, ...budget, start_time: `${brief.start}T00:00:00Z`, end_time: `${brief.end}T00:00:00Z`, targeting: JSON.stringify(targetingOf(set)), optimization_goal: set.optimize, billing_event: "IMPRESSIONS", bid_strategy: "LOWEST_COST_WITHOUT_CAP", dsa_payor: ads.payor, dsa_beneficiary: ads.beneficiary, status: "PAUSED" },
			`the ad set ${set.name} of ${project}/${brief.name}`,
		);
		keep();
	}
	for (const [picture, bytes] of [...brief.pictures].filter(([picture]) => !Object.hasOwn(kept.ids.images, picture))) {
		kept.ids.images[picture] = await upload(view, ads.account, bytes, `the picture ${picture} of ${project}/${brief.name}`);
		keep();
	}
	for (const ad of brief.ads.filter((ad) => !Object.hasOwn(kept.ids.creatives, ad.name))) {
		kept.ids.creatives[ad.name] = await made("adcreatives", creativeForm(piece, brief.name, ad, kept.ids.images[ad.picture] ?? ""), `the creative ${ad.name} of ${project}/${brief.name}`);
		keep();
	}
	for (const ad of brief.ads.filter((ad) => !Object.hasOwn(kept.ids.ads, ad.name))) {
		kept.ids.ads[ad.name] = await ask(`ad ${ad.name}`, "ads", { name: ad.name, adset_id: kept.ids.adSets[ad.adSet] ?? "", creative: JSON.stringify({ creative_id: kept.ids.creatives[ad.name] }), status: "PAUSED" }, `the ad ${ad.name} of ${project}/${brief.name}`);
		keep();
	}
	kept.state = "paused";
	keep();
	return [
		`campaign ${project}/${brief.name}: created paused on ${ads.account} (${kept.ids.campaign}), ${brief.adSets.length} ad set${brief.adSets.length === 1 ? "" : "s"} and ${brief.ads.length} ad${brief.ads.length === 1 ? "" : "s"}, spend_cap ${ads.capPerCampaign} ${currency}; nothing delivers until it is started`,
		`arthur meta ads show ${brief.name} prints it as Meta holds it, each preview link and the key to start it`,
	];
}
