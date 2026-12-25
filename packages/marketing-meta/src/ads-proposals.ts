import { daysLeft, leftOf } from "./ads-changes.ts";
import { type Judged, judged, measureOf } from "./ads-judge.ts";
import { field } from "./graph-api.ts";

// What the ads report proposes (spec/roadmap.md, entry 129), each with its reason in numbers and its exact command: end
// the campaign; pause a weak ad; a new ad; move budget between ad sets. Nothing is sent to Meta here: each command asks
// the owner on its own (entry 128). A resume is never proposed. Money is in the account's minor units.

// The budget moves when one ad set's cost per outcome is at most two thirds of another's: a fifth of the weaker one's remaining budget.
const [CHEAPER, DEARER, SHARE] = [2, 3, 0.2];
const DAY = 24 * 60 * 60 * 1000;

// An ad set as Meta holds it (`held`), what it spent, and its judged ads; `recorded` false for one Arthur's record lacks.
export type AdSetState = { readonly name: string; readonly recorded: boolean; readonly goal: string; readonly held: unknown; readonly spent: number; readonly ads: readonly Judged[] };

export type State = {
	readonly campaign: string;
	readonly project: string;
	readonly sets: readonly AdSetState[];
	readonly unit: "sign-up" | "result";
	// What the campaign spent since its start, the lower of its cap (capPerCampaign) and Meta's spend_cap, which is also
	// the most `ads budget` lets it spend, and the account's minimum daily budget.
	readonly spent: number;
	readonly limit: { readonly units: number; readonly named: string };
	readonly least: number;
	readonly now: number;
	readonly money: (units: number) => string;
};

export const over = (held: unknown, now: number): boolean => Date.parse(String(field(held, "end_time"))) <= now;

export function proposals(state: State): string[] {
	const { campaign, project, sets, spent, limit, now, money } = state;
	const command = (words: string) => `  arthur meta ads ${words} --project ${project}`;
	const ads = sets.flatMap((set) => set.ads);
	const verdicts = ads.filter(judged);
	const why = spent >= limit.units ? `it spent ${money(spent)}, ${limit.named} or more` : verdicts.length > 0 && verdicts.every((ad) => ad.verdict === "weak") ? `every judged ad is weak (${verdicts.length} judged of its ${ads.length})` : undefined;
	if (why !== undefined) return [`- end the campaign: ${why}`, command(`end ${campaign}`)];
	const lines: string[] = [];
	// The ad sets still delivering after the pauses below: only between those does budget move.
	const delivering: AdSetState[] = [];
	for (const set of sets.filter((each) => !over(each.held, now))) {
		const running = set.ads.filter((ad) => ad.status === "ACTIVE");
		// The worst first, and never the last running ad: pausing one moves its share of the ad set's budget to the others.
		const paused = running.filter((ad) => ad.recorded && ad.verdict === "weak").toSorted((a, b) => b.cost - a.cost || b.spend - a.spend).slice(0, Math.max(0, running.length - 1));
		for (const ad of paused) lines.push(`- pause ad ${ad.name} of ad set ${set.name}: ${ad.why}`, command(`pause ${campaign} ${ad.name}`));
		const left = running.length - paused.length;
		if (left > 0) delivering.push(set);
		if (left === 1 && set.recorded)
			lines.push(`- a new ad in ad set ${set.name}: ${paused.length > 0 ? `${running.length} running ads, 1 after the pause${paused.length === 1 ? "" : "s"}` : "1 running ad, with nothing running beside it to compare"}; write its text or take a new picture`, command(`add ${campaign} ${set.name} --name <n> --text-file <f> --picture <jpeg> --link <url>`));
	}
	return [...lines, ...move(state, delivering)];
}

// One move, from the dearest ad set to the cheapest comparable one: by sign-ups any two, by Meta's results only two of one goal.
function move({ campaign, project, sets, unit, spent, limit, least, now, money }: State, delivering: readonly AdSetState[]): string[] {
	const able = delivering
		.filter((set) => set.recorded && set.ads.some((ad) => ad.enough))
		.map((set) => ({ set, paid: set.ads.reduce((sum, ad) => sum + ad.spend, 0), got: set.ads.reduce((sum, ad) => sum + ad.outcomes, 0) }))
		.toSorted((a, b) => a.paid / a.got - b.paid / b.got);
	for (const weak of able.toReversed()) {
		// The cheapest of its kind: itself when nothing is cheaper, which the two thirds then refuse.
		const strong = able.find((each) => unit === "sign-up" || each.set.goal === weak.set.goal) ?? weak;
		if (DEARER * strong.paid * weak.got > CHEAPER * weak.paid * strong.got) continue;
		const daily = (set: AdSetState) => Number(field(set.held, "daily_budget") ?? 0) > 0;
		const budget = (set: AdSetState) => Number(field(set.held, daily(set) ? "daily_budget" : "lifetime_budget") ?? 0);
		const [from, to] = [weak.set, strong.set];
		const remaining = leftOf(from.held, budget(from), from.spent, now);
		const share = Math.floor(remaining * SHARE);
		// A daily budget gives up, and takes, whole units a day; what a day cannot take is left out, so the total never grows.
		const step = daily(from) ? Math.floor(share / daysLeft(from.held, now)) : share;
		const moved = daily(from) ? step * daysLeft(from.held, now) : share;
		const lower = budget(from) - step;
		const higher = budget(to) + (daily(to) ? Math.floor(moved / daysLeft(to.held, now)) : moved);
		// What `ads budget` and Meta would refuse is not proposed: under the account's daily minimum, a total under 110% of
		// what the ad set spent, or over the lower limit as `ads budget` counts it.
		const days = Math.round((Date.parse(String(field(from.held, "end_time"))) - Date.parse(String(field(from.held, "start_time")))) / DAY);
		const could = sets.reduce((sum, set) => sum + leftOf(set.held, set === from ? lower : set === to ? higher : budget(set), set.spent, now), spent);
		if (!(higher > budget(to) && could <= limit.units && (daily(from) ? lower : Math.round(lower / days)) >= least && (daily(from) || lower * 10 >= from.spent * 11))) continue;
		const { per, times } = measureOf(unit, weak.set.goal);
		const cost = (each: typeof weak) => money((each.paid / each.got) * times);
		const change = (set: AdSetState, next: number) => `${set.name}'s ${daily(set) ? "daily" : "total"} budget ${money(budget(set))} to ${money(next)}`;
		return [
			`- move budget from ad set ${from.name} to ${to.name}: cost per ${per} ${cost(strong)} in ${to.name} against ${cost(weak)} in ${from.name}; ${money(moved)} of the ${money(remaining)} ${from.name} has left (${SHARE * 100}%), the total unchanged: ${change(from, lower)}, then ${change(to, higher)}, in this order`,
			`  arthur meta ads budget ${campaign} ${from.name} ${lower / 100} --project ${project}`,
			`  arthur meta ads budget ${campaign} ${to.name} ${higher / 100} --project ${project}`,
		];
	}
	return [];
}
