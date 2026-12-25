import type { Host } from "@arthur/core/plugin";
import { type Kept, lowerLimit, readKept, spendCap } from "./ads-campaign.ts";
import { keptCampaign, unfinished } from "./ads-commands.ts";
import { judge, type Judged, measureOf } from "./ads-judge.ts";
import { alsoCounted, namesElsewhere } from "./ads-names.ts";
import { type AdSetState, over, proposals } from "./ads-proposals.ts";
import { adName, calendarOf, readRun, resultsOf } from "./ads-stats.ts";
import { adsView, field, text } from "./graph-api.ts";
import { adsOf, amount, keptNames, MINOR } from "./meta-ads.ts";
import type { Served } from "./meta-page.ts";

// `arthur meta ads report` (spec/roadmap.md, entry 129): each ad's verdict within its ad set and the proposals, from the
// reads of `ads stats` over the whole run. It only reads: a proposal is applied by entry 128's commands, on the owner's
// decision. ads-judge.ts judges, ads-proposals.ts proposes. docs/commands/meta.md, "The report".

// The lines of one campaign, or of every started one without `name`; a campaign Meta refuses does not hide the others.
// Every campaign's proposals come before any verdict, so a report cut to one message loses verdicts first.
// `daily`: only campaigns still within their dates, and nothing at all when there is none.
export async function adsReport(host: Host, { name: project, instance, piece }: Served, checkout: string, name: string | undefined, daily = false): Promise<string[]> {
	const ads = adsOf(instance, piece, project);
	const lines: string[] = [];
	const verdicts: string[] = [];
	const wanted: [string, Kept][] = [];
	for (const each of name === undefined ? keptNames(host.folder, project) : [name]) {
		try {
			const kept = name === undefined ? readKept(host.folder, project, each) : keptCampaign(host.folder, project, each);
			if (kept === undefined || (name === undefined && kept.state !== "started")) continue;
			if (kept.state === "creating") throw new Error(unfinished(kept, project, each));
			wanted.push([each, kept]);
		} catch (error) {
			if (name !== undefined) throw error;
			lines.push((error as Error).message);
		}
	}
	if (wanted.length > 0) {
		const calendar = await calendarOf(host, instance, ads.account, project);
		const cap = Math.round(ads.capPerCampaign * 100);
		const money = (units: number) => amount(units, calendar.currency);
		const minor = (value: unknown) => Math.round(Number(value ?? 0) * (MINOR[calendar.currency] ?? 100));
		for (const [campaign, kept] of wanted) {
			const which = `${project}/${campaign}`;
			try {
				const run = await readRun(instance, ads, checkout, which, kept, calendar);
				if (run === undefined) {
					if (!daily) lines.push(`campaign ${which}: no ads on Meta`);
					continue;
				}
				const now = host.clock.now().getTime();
				const ended = run.sets.every((set) => over(set, now));
				if (daily && ended) continue;
				const unit = ads.outcomes === undefined ? "result" : "sign-up";
				const elsewhere = namesElsewhere(host.folder, project, campaign);
				const listed = run.list.map((ad) => adName(kept, ad));
				const sets = run.sets.map((held): AdSetState => {
					const id = field(held, "id");
					const goal = text(field(held, "optimization_goal"));
					const numbers = run.list.filter((ad) => field(ad, "adset_id") === id).map((ad) => {
						const own = adName(kept, ad);
						const mine = (row: unknown) => field(row, "ad_id") === field(ad, "id");
						const row = run.whole.find(mine);
						return {
							name: own,
							recorded: Object.hasOwn(kept.ids.ads, own) && kept.ids.ads[own] === field(ad, "id"),
							status: text(field(ad, "effective_status")),
							spend: minor(field(row, "spend")),
							impressions: Number(field(row, "impressions") ?? 0),
							days: run.daily.filter((day) => mine(day) && Number(field(day, "impressions") ?? 0) > 0).length,
							outcomes: unit === "result" ? (resultsOf(row, goal) ?? 0) : typeof run.counts === "object" ? (run.counts.get(own) ?? 0) : 0,
							frequency: Number(field(row, "frequency") ?? 0),
							ctr: Number(field(row, "inline_link_click_ctr") ?? 0),
						};
					});
					// A count that holds another ad's sign-ups is no cost to judge by.
					const mixed = numbers.flatMap(({ name: own }) => {
						const too = alsoCounted(own, elsewhere, listed);
						return too === undefined ? [] : [`the sign-ups of ad ${own} include ${too}`];
					})[0];
					// A sign-ups command that failed leaves no ad good or weak: cheap clicks alone never make one good.
					const unavailable = typeof run.counts === "string" ? "sign-ups unavailable" : unit === "sign-up" ? mixed : resultsOf(undefined, goal) === undefined ? `results unknown for the goal ${goal}` : undefined;
					const recorded = Object.entries(kept.ids.adSets).find(([, each]) => each === id)?.[0];
					const spent = run.whole.filter((row) => field(row, "adset_id") === id).reduce<number>((sum, row) => sum + minor(field(row, "spend")), 0);
					return { name: recorded ?? text(field(held, "name")), recorded: recorded !== undefined, goal, held, spent, ads: judge(numbers, measureOf(unit, goal), money, unavailable) };
				});
				const spent = run.whole.reduce<number>((sum, row) => sum + minor(field(row, "spend")), 0);
				const held = await spendCap(adsView(instance), kept, which).catch((error: Error) => error);
				const limit = lowerLimit(cap, held instanceof Error ? 0 : held, money);
				lines.push(`campaign ${which}: since ${run.since}, through ${calendar.today} (${calendar.zone}), spent ${money(spent)} of ${limit.named}`);
				if (held instanceof Error) lines.push(`Meta's spend_cap could not be read, so this goes by capPerCampaign alone: ${held.message}`);
				if (unit === "result") lines.push("by Meta's results only");
				// Why the command failed is left to `ads stats`: this text goes into the event log and a message.
				if (typeof run.counts === "string") lines.push(`sign-ups unavailable: no ad is called good or weak today; arthur meta ads stats ${campaign} --project ${project} says why`);
				if (kept.state !== "started") lines.push(`no proposals: the campaign ${kept.state === "ended" ? "is ended" : "was never started"}`);
				else {
					if (ended) lines.push("its run has ended: nothing of it delivers");
					else if (!sets.some((set) => set.ads.some((ad) => ad.status === "ACTIVE"))) lines.push("no running ad: nothing to pause or move");
					const proposed = proposals({ campaign, project, sets, unit, spent, limit, least: Number(field(calendar.account, "min_daily_budget") ?? 0), now, money });
					lines.push(...(proposed.length === 0 ? ["proposals: none"] : ["proposals:", ...proposed]));
				}
				const of = wanted.length > 1 ? ` of campaign ${which}` : "";
				for (const set of sets) verdicts.push(`ad set ${set.name}${of}:`, ...set.ads.map((ad) => adLine(ad, unit, money)));
			} catch (error) {
				if (name !== undefined) throw error;
				lines.push(`campaign ${which}: ${(error as Error).message}`);
			}
		}
	}
	if (lines.length === 0) return daily ? [] : [`project ${project} has no started campaign; arthur meta ads status lists the ones Arthur keeps`];
	return [...lines, ...verdicts].map((line) => instance.hide.reduce((kept, secret) => (secret === "" ? kept : kept.replaceAll(secret, "[token]")), line));
}

// Without a verdict there is no count to show: the sign-ups are unavailable, or the goal's results unknown.
function adLine(ad: Judged, unit: "sign-up" | "result", money: (units: number) => string): string {
	const count = ad.verdict === "no verdict" ? "" : `, ${unit}s ${ad.outcomes}`;
	return [`- ad ${ad.name} (${ad.status}): ${ad.verdict}: ${ad.why}`, `spend ${money(ad.spend)}, impressions ${ad.impressions}, days of delivery ${ad.days}${count}`, ...ad.notes].join("; ");
}
