import type { Host } from "@arthur/core/plugin";
import { type Kept, readKept } from "./ads-campaign.ts";
import { every, keptCampaign, unfinished } from "./ads-commands.ts";
import { alsoCounted, namesElsewhere } from "./ads-names.ts";
import { type Signups, signups } from "./ads-outcomes.ts";
import { adsView, field, type Instance, mask, text } from "./graph-api.ts";
import { adsOf, amount, keptNames, MINOR, readAccount } from "./meta-ads.ts";
import type { AdsPiece, MetaPiece } from "./meta-page.ts";

// `arthur meta ads stats` (spec/roadmap.md, entry 127): each ad's numbers per day and since its campaign's start,
// days in the ad account's time zone, beside the project's own sign-ups. Reach cannot be added up day by day, so the
// numbers since the start are a request of their own (time_increment=all_days). Meta leaves out an ad or day with no
// delivery: it prints zeros. ads-report.ts (entry 129) judges from the same reads. docs/commands/meta.md.

const FIELDS = "ad_id,ad_name,adset_id,spend,impressions,reach,frequency,inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click,actions,cost_per_action_type,optimization_goal";
// The entry of `actions` each goal's results are; a REACH ad set's results are the `reach` field itself.
const ACTIONS: Readonly<Record<string, readonly [type: string, name: string]>> = { LANDING_PAGE_VIEWS: ["landing_page_view", "landing page views"], LINK_CLICKS: ["link_click", "link clicks"] };
const DAY = 24 * 60 * 60 * 1000;

// The ad account as read, its currency and time zone, and today there.
export type Calendar = { readonly account: unknown; readonly currency: string; readonly zone: string; readonly today: string; readonly day: (at: number) => string };

export async function calendarOf(host: Host, instance: Instance, account: string, project: string): Promise<Calendar> {
	const read = await readAccount(instance, account, project);
	// Node's own error for a zone that is none names it, so the zone is masked before it is used.
	const [currency, zone] = [text(field(read, "currency")), mask(instance.hide, text(field(read, "timezone_name")))];
	const format = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
	return { account: read, currency, zone, today: format.format(host.clock.now()), day: (at) => format.format(at) };
}

// One campaign as Meta holds it now: its ads and ad sets, the rows per day from `from` and since `since`, its start.
export type Run = { readonly since: string; readonly from: string; readonly list: readonly unknown[]; readonly sets: readonly unknown[]; readonly daily: readonly unknown[]; readonly whole: readonly unknown[]; readonly counts: Signups | undefined };

// The last `days` days are read one by one, all since the start without it. Undefined: Meta holds no ads of it.
export async function readRun(instance: Instance, ads: AdsPiece, checkout: string, which: string, kept: Kept, calendar: Calendar, days?: number): Promise<Run | undefined> {
	const { today } = calendar;
	const view = adsView(instance);
	const id = kept.ids.campaign ?? "";
	const list = await every(view, `${id}/ads`, { fields: "name,adset_id,effective_status" }, `the ads of ${which}`, Object.keys(kept.ids.ads).length);
	if (list.length === 0) return undefined;
	const sets = await every(view, `${id}/adsets`, { fields: "name,daily_budget,lifetime_budget,end_time,optimization_goal,start_time" }, `the ad sets of ${which}`, Object.keys(kept.ids.adSets).length);
	const start = calendar.day(Math.min(...sets.map((set) => Date.parse(String(field(set, "start_time"))))));
	// A campaign yet to start is asked of today alone: Meta refuses a range that ends before it begins.
	const since = start < today ? start : today;
	const listed = days ?? (Date.parse(today) - Date.parse(since)) / DAY + 1;
	const earliest = new Date(Date.parse(today) - (listed - 1) * DAY).toISOString().slice(0, 10);
	const from = earliest > since ? earliest : since;
	const insights = (first: string, increment: string, most: number) =>
		every(view, `${id}/insights`, { level: "ad", fields: FIELDS, time_increment: increment, time_range: JSON.stringify({ since: first, until: today }), use_unified_attribution_setting: "true", limit: "500" }, `the stats of ${which}`, most);
	const daily = await insights(from, "1", list.length * listed);
	const whole = await insights(since, "all_days", list.length);
	const counts = ads.outcomes === undefined ? undefined : await signups(ads.outcomes, checkout, since, today);
	return { since, from, list, sets, daily, whole, counts };
}

// The record's name is the utm_content Arthur set on the ad's link, whatever the ad is called on Meta now.
export const adName = (kept: Kept, ad: unknown): string => Object.entries(kept.ids.ads).find(([, each]) => each === field(ad, "id"))?.[0] ?? text(field(ad, "name"));

// The results one row of insights counts for its ad set's goal; undefined for a goal Arthur never sets.
export function resultsOf(row: unknown, goal: unknown): number | undefined {
	if (goal === "REACH") return Number(field(row, "reach") ?? 0);
	const [type] = ACTIONS[String(goal)] ?? [];
	return type === undefined ? undefined : Number(actionOf(row, "actions", type) ?? 0);
}

function actionOf(row: unknown, key: string, type: string): unknown {
	const list = field(row, key);
	return field((Array.isArray(list) ? list : []).find((each) => field(each, "action_type") === type), "value");
}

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
	const calendar = await calendarOf(host, instance, ads.account, project);
	const { currency, zone, today } = calendar;
	for (const [campaign, kept] of wanted) {
		const which = `${project}/${campaign}`;
		let run: Run | undefined;
		try {
			run = await readRun(instance, ads, checkout, which, kept, calendar, days);
		} catch (error) {
			// Nor does one campaign Meta refuses; one named alone fails the command.
			if (name !== undefined) throw error;
			lines.push(`campaign ${which}: ${(error as Error).message}`);
			continue;
		}
		if (run === undefined) {
			lines.push(`campaign ${which}: no ads on Meta`);
			continue;
		}
		const { since, from, list, sets, daily, whole, counts } = run;
		lines.push(`campaign ${which}: since ${since}, through ${today} (${zone})`);
		if (typeof counts === "string") lines.push(`sign-ups unavailable: ${counts}`);
		const elsewhere = namesElsewhere(host.folder, project, campaign);
		const listed = list.map((ad) => adName(kept, ad));
		for (const ad of list) {
			const adId = field(ad, "id");
			const own = adName(kept, ad);
			const goal = field(sets.find((set) => field(set, "id") === field(ad, "adset_id")), "optimization_goal");
			const mine = (row: unknown) => field(row, "ad_id") === adId;
			const too = alsoCounted(own, elsewhere, listed);
			const signed = typeof counts === "object" ? `, sign-ups ${counts.get(own) ?? 0}${too === undefined ? "" : `, which include ${too}`}` : "";
			lines.push(`ad ${own}: ${text(field(ad, "effective_status"))}`);
			lines.push(`  since ${since}: ${numbers(whole.find(mine), goal, currency)}${signed}`);
			for (let at = Date.parse(from); at <= Date.parse(today); at += DAY) {
				const day = new Date(at).toISOString().slice(0, 10);
				lines.push(`  ${day}: ${numbers(daily.find((row) => mine(row) && field(row, "date_start") === day), goal, currency)}`);
			}
		}
		const others = typeof counts === "object" ? [...counts].filter(([utm, count]) => count > 0 && !listed.includes(utm) && !elsewhere.has(utm)) : [];
		if (others.length > 0) lines.push(strangers(others));
	}
	return lines;
}

// The sign-ups under a utm_content no ad has. Anyone can put one in a link, so each is quoted, on one line, without
// control or formatting characters, at most 100 characters and 20 of them, the largest counts first.
function strangers(counts: readonly (readonly [string, number])[]): string {
	const shown = counts.toSorted(([, a], [, b]) => b - a).slice(0, 20).map(([utm, count]) => {
		const clean = Array.from(utm.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ""));
		return `${JSON.stringify(clean.length > 100 ? `${clean.slice(0, 100).join("")}…` : clean.join(""))} ${count}`;
	});
	const rest = counts.length - shown.length;
	return `sign-ups under a utm_content no ad has, each written by visitors in a link: ${shown.join(", ")}${rest > 0 ? `, and ${rest} more` : ""}`;
}

// One row of insights as text, `undefined` (no delivery) all zeros. Meta's money is in the account's currency, not its
// minor units. Nothing spent costs 0; money spent with no result has no cost.
function numbers(row: unknown, goal: unknown, currency: string): string {
	const count = (value: unknown) => Number(value ?? 0);
	const [spend, reach, clicks] = [count(field(row, "spend")), count(field(row, "reach")), count(field(row, "inline_link_clicks"))];
	const [frequency, ctr] = ["frequency", "inline_link_click_ctr"].map((key) => Number(count(field(row, key)).toFixed(2)));
	const money = (value: unknown) => amount(Number(value) * (MINOR[currency] ?? 100), currency);
	const cost = (results: number, per: unknown) => (results > 0 ? money(per) : spend === 0 ? money(0) : "none");
	const [type, name] = ACTIONS[String(goal)] ?? [];
	let result = `results unknown for the goal ${text(goal)}`;
	if (goal === "REACH") result = `results ${reach} (reach), cost per 1000 reached ${cost(reach, (spend * 1000) / reach)}`;
	if (type !== undefined) {
		const results = resultsOf(row, goal) ?? 0;
		result = `results ${results} (${name}), cost per result ${cost(results, actionOf(row, "cost_per_action_type", type))}`;
	}
	return `spend ${money(spend)}, impressions ${count(field(row, "impressions"))}, reach ${reach}, frequency ${frequency}, link clicks ${clicks}, CTR ${ctr}%, cost per link click ${cost(clicks, field(row, "cost_per_inline_link_click"))}, ${result}`;
}
