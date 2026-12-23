import type { Host } from "@arthur/core/plugin";
import { type Kept, readKept } from "./ads-campaign.ts";
import { every, keptCampaign, unfinished } from "./ads-commands.ts";
import { type Signups, signups } from "./ads-outcomes.ts";
import { adsView, field, type Instance, text } from "./graph-api.ts";
import { adsOf, amount, keptNames, MINOR, readAccount } from "./meta-ads.ts";
import type { MetaPiece } from "./meta-page.ts";

// `arthur meta ads stats` (spec/roadmap.md, entry 127): each ad's numbers per day and since its campaign's start,
// days in the ad account's time zone, beside the project's own sign-ups. Reach cannot be added up day by day, so the
// numbers since the start are a request of their own (time_increment=all_days). Meta leaves out an ad or day with no
// delivery: it prints zeros. docs/commands/meta.md.

const FIELDS = "ad_id,ad_name,adset_id,spend,impressions,reach,frequency,inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click,actions,cost_per_action_type,optimization_goal";
// The entry of `actions` each goal's results are; a REACH ad set's results are the `reach` field itself.
const ACTIONS: Readonly<Record<string, readonly [type: string, name: string]>> = { LANDING_PAGE_VIEWS: ["landing_page_view", "landing page views"], LINK_CLICKS: ["link_click", "link clicks"] };
const DAY = 24 * 60 * 60 * 1000;


export async function statsOfAds(host: Host, instance: Instance, piece: MetaPiece, project: string, checkout: string, name: string | undefined, days: number): Promise<string[]> {
	const ads = adsOf(instance, piece, project);
	const lines: string[] = [];
	const wanted: [string, Kept][] = [];
	for (const each of name === undefined ? keptNames(host.folder, project) : [name]) {
		try {
			const kept = name === undefined ? readKept(host.folder, project, each) : keptCampaign(host.folder, project, each);
			if (kept?.state === "creating") throw new Error(unfinished(kept, project, each));
			if (kept !== undefined) wanted.push([each, kept]);
		} catch (error) {
			// One campaign's broken or unfinished record does not hide the others.
			if (name !== undefined) throw error;
			lines.push((error as Error).message);
		}
	}
	if (wanted.length === 0) return lines.length === 0 ? ["campaigns: none"] : lines;
	const account = await readAccount(instance, ads.account, project);
	const [currency, zone] = [text(field(account, "currency")), text(field(account, "timezone_name"))];
	const format = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
	const today = format.format(host.clock.now());
	const view = adsView(instance);
	for (const [campaign, kept] of wanted) {
		const id = kept.ids.campaign ?? "";
		const which = `${project}/${campaign}`;
		const list = await every(view, `${id}/ads`, { fields: "name,adset_id,effective_status" }, `the ads of ${which}`, Object.keys(kept.ids.ads).length);
		if (list.length === 0) {
			lines.push(`campaign ${which}: no ads on Meta`);
			continue;
		}
		const sets = await every(view, `${id}/adsets`, { fields: "optimization_goal,start_time" }, `the ad sets of ${which}`, Object.keys(kept.ids.adSets).length);
		const start = format.format(Math.min(...sets.map((set) => Date.parse(String(field(set, "start_time"))))));
		// A campaign yet to start is asked of today alone: Meta refuses a range that ends before it begins.
		const since = start < today ? start : today;
		const earliest = new Date(Date.parse(today) - (days - 1) * DAY).toISOString().slice(0, 10);
		const from = earliest > since ? earliest : since;
		const insights = (first: string, increment: string, most: number) =>
			every(view, `${id}/insights`, { level: "ad", fields: FIELDS, time_increment: increment, time_range: JSON.stringify({ since: first, until: today }), use_unified_attribution_setting: "true", limit: "500" }, `the stats of ${which}`, most);
		const daily = await insights(from, "1", list.length * days);
		const whole = await insights(since, "all_days", list.length);
		const counts: Signups | undefined = ads.outcomes === undefined ? undefined : await signups(ads.outcomes, checkout, since, today);
		lines.push(`campaign ${which}: since ${since}, through ${today} (${zone})`);
		if (typeof counts === "string") lines.push(`sign-ups unavailable: ${counts}`);
		const named = new Set<string>();
		for (const ad of list) {
			const adId = field(ad, "id");
			// The record's name is the utm_content Arthur set on the ad's link, whatever the ad is called on Meta now.
			const adName = Object.entries(kept.ids.ads).find(([, each]) => each === adId)?.[0] ?? text(field(ad, "name"));
			named.add(adName);
			const goal = field(sets.find((set) => field(set, "id") === field(ad, "adset_id")), "optimization_goal");
			const mine = (row: unknown) => field(row, "ad_id") === adId;
			const signed = typeof counts === "object" ? `, sign-ups ${counts.get(adName) ?? 0}` : "";
			lines.push(`ad ${adName}: ${text(field(ad, "effective_status"))}`);
			lines.push(`  since ${since}: ${numbers(whole.find(mine), goal, currency)}${signed}`);
			for (let at = Date.parse(from); at <= Date.parse(today); at += DAY) {
				const day = new Date(at).toISOString().slice(0, 10);
				lines.push(`  ${day}: ${numbers(daily.find((row) => mine(row) && field(row, "date_start") === day), goal, currency)}`);
			}
		}
		const others = typeof counts === "object" ? [...counts].filter(([utm, count]) => count > 0 && !named.has(utm)) : [];
		if (others.length > 0) lines.push(`sign-ups under a utm_content no ad of this campaign has: ${others.map(([utm, count]) => `${text(utm)} ${count}`).join(", ")}`);
	}
	return lines;
}

// One row of insights as text, `undefined` (no delivery) all zeros. Meta's money is in the account's currency, not its
// minor units. Nothing spent costs 0; money spent with no result has no cost.
function numbers(row: unknown, goal: unknown, currency: string): string {
	const count = (value: unknown) => Number(value ?? 0);
	const [spend, reach, clicks] = [count(field(row, "spend")), count(field(row, "reach")), count(field(row, "inline_link_clicks"))];
	const [frequency, ctr] = ["frequency", "inline_link_click_ctr"].map((key) => Number(count(field(row, key)).toFixed(2)));
	const money = (value: unknown) => amount(Number(value) * (MINOR[currency] ?? 100), currency);
	const cost = (results: number, per: unknown) => (results > 0 ? money(per) : spend === 0 ? money(0) : "none");
	const action = (key: string, type: string) => {
		const list = field(row, key);
		return field((Array.isArray(list) ? list : []).find((each) => field(each, "action_type") === type), "value");
	};
	const [type, name] = ACTIONS[String(goal)] ?? [];
	let result = `results unknown for the goal ${text(goal)}`;
	if (goal === "REACH") result = `results ${reach} (reach), cost per 1000 reached ${cost(reach, (spend * 1000) / reach)}`;
	if (type !== undefined) {
		const results = count(action("actions", type));
		result = `results ${results} (${name}), cost per result ${cost(results, action("cost_per_action_type", type))}`;
	}
	return `spend ${money(spend)}, impressions ${count(field(row, "impressions"))}, reach ${reach}, frequency ${frequency}, link clicks ${clicks}, CTR ${ctr}%, cost per link click ${cost(clicks, field(row, "cost_per_inline_link_click"))}, ${result}`;
}
