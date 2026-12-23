// The verdicts of the ads report (spec/roadmap.md, entry 129): the ads of one ad set, which share an audience and a
// budget, compared once each has enough data. The numbers are these constants, stated in docs/commands/meta.md, "The
// report". Money is in the account's minor units.

// The least data before an ad is judged: days of delivery, impressions, and a spend of this many times the ad set's cost per outcome.
const [DAYS, IMPRESSIONS, TIMES] = [3, 1000, 2];
// Against the median cost of the ad set's judged ads: good at most this many times it, weak at least this many.
const [GOOD, WEAK] = [0.8, 1.5];
// Above this frequency and below this click-through rate (percent) an ad that delivered gets a note.
const [FREQUENCY, CTR] = [3, 0.5];

// One ad's numbers since the start; `outcomes` its sign-ups, else Meta's results for its ad set's goal; `recorded` false for
// an ad Arthur's record lacks, which no command of Arthur's can name.
export type Numbers = { readonly name: string; readonly recorded: boolean; readonly status: string; readonly spend: number; readonly impressions: number; readonly days: number; readonly outcomes: number; readonly frequency: number; readonly ctr: number };

export type Verdict = "good" | "middling" | "weak" | "too early" | "no comparison" | "no verdict";

// `enough`: it has the least data, whether or not there is another ad to compare it with; `cost` per outcome, Infinity with none.
export type Judged = Numbers & { readonly verdict: Verdict; readonly why: string; readonly enough: boolean; readonly cost: number; readonly notes: readonly string[] };

export const judged = (ad: Judged): boolean => ad.verdict === "good" || ad.verdict === "middling" || ad.verdict === "weak";

// `unit` is what an outcome is called; `unavailable`, why no ad of this set can be judged at all.
export function judge(ads: readonly Numbers[], unit: "sign-up" | "result", money: (units: number) => string, unavailable?: string): Judged[] {
	const [spent, got] = ads.reduce(([spend, outcomes], ad) => [spend + ad.spend, outcomes + ad.outcomes], [0, 0]);
	const lacking = (ad: Numbers): string[] => [
		...(ad.days < DAYS ? [`${DAYS - ad.days} more day${DAYS - ad.days === 1 ? "" : "s"} of delivery`] : []),
		...(ad.impressions < IMPRESSIONS ? [`${IMPRESSIONS - ad.impressions} more impression${IMPRESSIONS - ad.impressions === 1 ? "" : "s"}`] : []),
		// Without one outcome in the set there is no cost to hold a spend against, and nothing spent is no cost either; multiplied,
		// not divided, so the limit is exact.
		...(got === 0 ? [`a ${unit} in its ad set, without which there is no cost per ${unit}`] : ad.spend === 0 || ad.spend * got < TIMES * spent ? [`${money(Math.max(1, Math.ceil((TIMES * spent) / got) - ad.spend))} more spend`] : []),
	];
	const enough = unavailable === undefined ? ads.filter((ad) => lacking(ad).length === 0) : [];
	const costs = enough.filter((ad) => ad.outcomes > 0).map((ad) => ad.spend / ad.outcomes).toSorted((a, b) => a - b);
	const median = ((costs[Math.floor((costs.length - 1) / 2)] ?? 0) + (costs[Math.ceil((costs.length - 1) / 2)] ?? 0)) / 2;
	const verdict = (ad: Numbers): [Verdict, string] => {
		if (unavailable !== undefined) return ["no verdict", unavailable];
		if (ads.length === 1) return ["no comparison", "the only ad of its ad set"];
		if (!enough.includes(ad)) return ["too early", `needs ${lacking(ad).join(", ")}`];
		if (ad.outcomes === 0) return ["weak", `no ${unit} after ${money(ad.spend)}, at least twice the ad set's ${money(spent / got)} per ${unit}`];
		if (enough.length < 2) return ["no comparison", "no other ad of its ad set has enough data yet"];
		const ratio = ad.spend / ad.outcomes / median;
		// The slack is for the division alone: exactly 0.8 and 1.5 times count.
		const word = ratio <= GOOD + 1e-9 ? "good" : ratio >= WEAK - 1e-9 ? "weak" : "middling";
		return [word, `cost per ${unit} ${money(ad.spend / ad.outcomes)}, ${ratio.toFixed(2)} times the ad set's median ${money(median)}`];
	};
	return ads.map((ad) => {
		const [word, why] = verdict(ad);
		const notes = ad.impressions === 0 ? [] : [...(ad.frequency > FREQUENCY ? [`seen too often (frequency ${Number(ad.frequency.toFixed(2))})`] : []), ...(ad.ctr < CTR ? [`CTR ${Number(ad.ctr.toFixed(2))}%, below ${CTR}%`] : [])];
		return { ...ad, verdict: word, why, enough: enough.includes(ad), cost: ad.outcomes > 0 ? ad.spend / ad.outcomes : Number.POSITIVE_INFINITY, notes };
	});
}
