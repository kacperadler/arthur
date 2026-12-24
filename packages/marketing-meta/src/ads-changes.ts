import type { Host } from "@arthur/core/plugin";
import { type Kept, setState } from "./ads-campaign.ts";
import { adLine, CAMPAIGN_FIELDS, campaignLine, CREATIVE_FIELDS, digest, every, keptCampaign, SET_FIELDS, setLine, unfinished } from "./ads-commands.ts";
import { feedback } from "./ads-watch.ts";
import { adsView, call, field, type Instance, send, text } from "./graph-api.ts";
import { adsOf, amount, MINOR, readAccount } from "./meta-ads.ts";
import type { AdsPiece, MetaPiece } from "./meta-page.ts";
import { type Done, gate } from "./meta-writes.ts";

// `arthur meta ads pause|resume|budget|end` (spec/roadmap.md, entry 128): each change of a started campaign only on the
// owner's `outside` decision (`decision.owner`, used once) for its key, `meta ads <verb> <project>/<campaign>[/<ad or ad
// set>]`, a budget's new amount, and a hash of the target as Meta holds it at that moment. Without `--decision` nothing
// is sent. An ended campaign is paused for good: no verb changes it again. docs/commands/meta.md.

const DAY = 24 * 60 * 60 * 1000;

type Change = { readonly host: Host; readonly instance: Instance; readonly project: string; readonly name: string; readonly which: string; readonly kept: Kept; readonly flags: ReadonlyMap<string, string> };

// The record of a campaign in one of `states`, else one line saying why it does not change.
export function changeable(folder: string, project: string, name: string, states: readonly Kept["state"][]): Kept {
	const kept = keptCampaign(folder, project, name);
	if (states.includes(kept.state)) return kept;
	if (kept.state === "creating") throw new Error(unfinished(kept, project, name));
	throw new Error(kept.state === "ended" ? `campaign ${project}/${name} is ended: nothing of it changes again` : `campaign ${project}/${name} was never started, nothing of it runs: arthur meta ads start ${name} starts it`);
}

// The id the record holds under `target`; an own key only, since a word like `constructor` passes the name rule.
export function idOf(ids: Readonly<Record<string, string>>, target: string, what: string, project: string, name: string): string {
	const id = Object.hasOwn(ids, target) ? ids[target] : undefined;
	if (id === undefined) throw new Error(`campaign ${project}/${name} has no ${what} ${target}; arthur meta ads show ${name} lists them`);
	return id;
}

// The spend_cap Meta holds for the campaign, set from capPerCampaign when it was created, in minor units; 0: none.
export async function spendCap(view: Instance, kept: Kept, which: string): Promise<number> {
	return Number(field(await call(view, kept.ids.campaign ?? "", { fields: "spend_cap" }, `campaign ${which}`, "ads_read"), "spend_cap") ?? 0);
}

// The lines to print and the exit code; a refusal throws one line. The caller checked the verb, words and flags.
export async function changeCommand(host: Host, instance: Instance, piece: MetaPiece, project: string, verb: string, words: readonly string[], flags: ReadonlyMap<string, string>): Promise<Done> {
	const ads = adsOf(instance, piece, project);
	const [name = "", target = "", wanted = ""] = words;
	const change = { host, instance, project, name, which: `${project}/${name}`, kept: changeable(host.folder, project, name, ["started"]), flags };
	if (verb === "ads end") return end(change);
	if (verb === "ads budget") return budget(change, ads, target, wanted);
	return turn(change, verb === "ads pause" ? "pause" : "resume", target);
}

// The campaign paused on Meta and recorded `ended`; a POST Meta did not confirm leaves it `started`, still watched.
async function end({ host, instance, project, name, which, kept, flags }: Change): Promise<Done> {
	const [view, id] = [adsView(instance), kept.ids.campaign ?? ""];
	const campaign = await call(view, id, { fields: CAMPAIGN_FIELDS }, `campaign ${which}`, "ads_read");
	const refused = gate(host, flags, project, `meta ads end ${which} ${digest([campaignLine(campaign)])}`, `meta ads end ${which}`);
	if (refused !== undefined) return refused;
	await send(view, "POST", id, { status: "PAUSED" }, `campaign ${which}`, "ads_management");
	setState(host.folder, project, name, kept, "ended");
	return { code: 0, lines: [`campaign ${which} ended: paused on Meta for good; arthur meta ads stats ${name} still reads its numbers`] };
}

// One ad paused or set ACTIVE; its key hashes the ad and its creative, so the yes is for what the ad shows.
async function turn({ host, instance, project, name, which, kept, flags }: Change, word: "pause" | "resume", ad: string): Promise<Done> {
	const [view, id] = [adsView(instance), idOf(kept.ids.ads, ad, "ad", project, name)];
	const held = await call(view, id, { fields: "name,status,effective_status,adset_id,creative,ad_review_feedback" }, `the ad ${ad} of ${which}`, "ads_read");
	if (word === "resume" && field(held, "effective_status") === "DISAPPROVED")
		throw new Error(`ad ${ad} of campaign ${which} was disapproved by Meta (${feedback(held, instance.hide)}): it is not resumed; arthur meta ads add makes a new one`);
	const creative = await call(view, text(field(field(held, "creative"), "id")), { fields: CREATIVE_FIELDS }, `the creative of ${ad} in ${which}`, "ads_read");
	const refused = gate(host, flags, project, `meta ads ${word} ${which}/${ad} ${digest([adLine(held, creative)])}`, `meta ads ${word} ${which}/${ad}`);
	if (refused !== undefined) return refused;
	await send(view, "POST", id, { status: word === "pause" ? "PAUSED" : "ACTIVE" }, `the ad ${ad} of ${which}`, "ads_management");
	return { code: 0, lines: [word === "pause" ? `ad ${ad} of campaign ${which} paused` : `ad ${ad} of campaign ${which} set ACTIVE: it delivers once Meta approves it, while its ad set and campaign are active`] };
}

// The days an ad set has left to its end, today counted whole; NaN for one with no end on Meta.
export const daysLeft = (set: unknown, now: number): number => Math.max(0, Math.ceil((Date.parse(String(field(set, "end_time"))) - Math.max(now, Date.parse(String(field(set, "start_time"))))) / DAY));

// What an ad set can still spend under `limit`, in minor units: a total budget less what it spent, a daily one times the days left.
export const leftOf = (set: unknown, limit: number, spent: number, now: number): number => (Number(field(set, "daily_budget") ?? 0) === 0 ? Math.max(0, limit - spent) : limit * daysLeft(set, now));

// One ad set's budget, of the kind it has (total or daily). The money first: the most the campaign can spend after the
// change, plus what it spent, within the cap and within Meta's spend_cap, which a raised capPerCampaign leaves where it
// was (AR0860), and the new daily share not below the account's minimum. Meta's own refusals (a budget under 110% of the
// ad set's spend, a fifth change in an hour) come back with Meta's line.
async function budget({ host, instance, project, name, which, kept, flags }: Change, ads: AdsPiece, adSet: string, wanted: string): Promise<Done> {
	const setId = idOf(kept.ids.adSets, adSet, "ad set", project, name);
	if (!/^\d{1,9}(\.\d{1,2})?$/.test(wanted) || Number(wanted) === 0) throw new Error(`${wanted} is not a budget: a positive amount in the account's currency, such as 500 or 12.50`);
	const account = await readAccount(instance, ads.account, project);
	const currency = text(field(account, "currency"));
	// Meta's budgets are in minor units, its insights' spend in the currency itself.
	const minor = (value: unknown) => Math.round(Number(value ?? 0) * (MINOR[currency] ?? 100));
	const money = (units: number) => amount(units, currency);
	const [view, id, next] = [adsView(instance), kept.ids.campaign ?? "", minor(wanted)];
	const sets = await every(view, `${id}/adsets`, { fields: SET_FIELDS }, `the ad sets of ${which}`, Object.keys(kept.ids.adSets).length);
	const set = sets.find((each) => field(each, "id") === setId);
	if (set === undefined) throw new Error(`Meta holds no ad set ${adSet} in campaign ${which}; arthur meta ads show ${name} prints what it holds`);
	const rows = await every(view, `${id}/insights`, { level: "adset", fields: "adset_id,spend", date_preset: "maximum", limit: "500" }, `the spend of ${which}`, sets.length);
	const spentBy = (of: readonly unknown[]) => of.reduce<number>((sum, row) => sum + minor(field(row, "spend")), 0);
	const dailyOf = (each: unknown) => Number(field(each, "daily_budget") ?? 0);
	const [from, to] = [(each: unknown) => Date.parse(String(field(each, "start_time"))), (each: unknown) => Date.parse(String(field(each, "end_time")))];
	const now = host.clock.now().getTime();
	let left = 0;
	for (const each of sets) {
		const daily = dailyOf(each);
		const limit = each === set ? next : daily > 0 ? daily : Number(field(each, "lifetime_budget") ?? 0);
		const more = leftOf(each, limit, spentBy(rows.filter((row) => field(row, "adset_id") === field(each, "id"))), now);
		if (!Number.isFinite(more)) throw new Error(`ad set ${text(field(each, "name"))} of campaign ${which} has no end on Meta, so what it can spend is unknown; give it one, or end the campaign`);
		left += more;
	}
	const daily = dailyOf(set) > 0;
	const share = daily ? next : Math.round(next / Math.round((to(set) - from(set)) / DAY));
	const least = Number(field(account, "min_daily_budget"));
	if (share < least) throw new Error(`ad set ${adSet}'s daily share would be ${money(share)}, below the account's minimum of ${money(least)} a day (min_daily_budget)`);
	const [spent, held] = [spentBy(rows), await spendCap(view, kept, which)];
	const passed = [
		...(spent + left > Math.round(ads.capPerCampaign * 100) ? [`${project}'s cap of ${ads.capPerCampaign} ${currency} per campaign (capPerCampaign)`] : []),
		...(held > 0 && spent + left > held ? [`the ${money(held)} Meta stops it at (spend_cap, set when the campaign was created; no command raises it)`] : []),
	];
	if (passed.length > 0) throw new Error(`campaign ${which} could then spend ${money(spent + left)}, ${money(spent)} spent already and ${money(left)} more, over ${passed.join(" and over ")}`);
	const refused = gate(host, flags, project, `meta ads budget ${which}/${adSet} ${money(next)} ${digest([setLine(set)])}`, `meta ads budget ${which}/${adSet}`);
	if (refused !== undefined) return refused;
	const key = daily ? "daily_budget" : "lifetime_budget";
	await send(view, "POST", setId, { [key]: String(next) }, `the budget of the ad set ${adSet} of ${which}`, "ads_management");
	return { code: 0, lines: [`ad set ${adSet} of campaign ${which}: ${daily ? "daily" : "total"} budget ${money(next)} (was ${money(Number(field(set, key)))})`] };
}
