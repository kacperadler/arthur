import type { Clock } from "@arthur/core/clock";
import { field, get, type Served, text } from "./umami-api.ts";
import { params, type Range, span } from "./umami-range.ts";

// What one project's website is asked: its counts beside those of the comparison period (AR0834), its top rows of a type
// and its pageviews and sessions per day or month (AR0835). docs/commands/umami.md. Paths, titles, referrers and event
// names come from whoever visits a site: each is printed through `text`, as data.

// What `metrics` ranks. Umami's `distinctId` (a visitor's own id) and `query` (raw query strings, which may hold an email
// or a token) are not among them.
const TYPES = ["path", "entry", "exit", "title", "referrer", "domain", "channel", "event", "tag", "hostname", "country", "region", "city", "browser", "os", "device", "screen", "language", "utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm"];
const ROWS = 10;
const MOST_ROWS = 50;
// The most days or months `pageviews` prints.
const MOST_BUCKETS = 62;

// What Umami counts of a range, and of the period it is compared with.
export type Counts = { readonly visitors: number; readonly visits: number; readonly pageviews: number; readonly bounces: number; readonly totaltime: number };

export async function counts(clock: Clock, { instance, website }: Served, range: Range, compare: "prev" | "yoy"): Promise<[Counts, Counts]> {
	const what = `website ${website}'s stats`;
	const answer = await get(instance, `websites/${website}/stats`, { ...params(clock, range), compare }, what);
	const read = (of: unknown): Counts => {
		const number = (key: string) => {
			const value = field(of, key);
			if (typeof value !== "number") throw new Error(`instance ${instance.label}: the answer for ${what} holds no number ${key}`);
			return value;
		};
		return { visitors: number("visitors"), visits: number("visits"), pageviews: number("pageviews"), bounces: number("bounces"), totaltime: number("totaltime") };
	};
	return [read(answer), read(field(answer, "comparison"))];
}

// In percent of the earlier value; `n/a` when there is nothing to divide by.
export function change(current: number | undefined, earlier: number | undefined): string {
	if (current === undefined || earlier === undefined || earlier === 0) return "n/a";
	const percent = Math.round(((current - earlier) / earlier) * 100);
	return `${percent > 0 ? "+" : ""}${percent}%`;
}

// The first `most` rows of a type, as Umami ranks them.
export async function top(clock: Clock, { instance, website }: Served, range: Range, type: string, most: number): Promise<{ readonly value: string; readonly count: number }[]> {
	const what = `website ${website}'s ${type} metrics`;
	const answer = await get(instance, `websites/${website}/metrics`, { ...params(clock, range), type, limit: String(most) }, what);
	if (!Array.isArray(answer)) throw new Error(`instance ${instance.label}: the answer for ${what} is not a list`);
	// v3.4.1 ranks every channel whatever `limit` says, so the rows are cut here too.
	return answer.slice(0, most).map((row) => {
		const count = field(row, "y");
		if (typeof count !== "number") throw new Error(`instance ${instance.label}: the answer for ${what} holds a row without a number y`);
		// Umami groups cities by country too, so two rows may share a city's name.
		const country = type === "city" ? field(row, "country") : undefined;
		return { value: `${text(field(row, "x"), instance.token)}${typeof country === "string" && country !== "" ? ` (${text(country, instance.token)})` : ""}`, count };
	});
}

export async function metrics(clock: Clock, site: Served, range: Range, type: string, limit = String(ROWS)): Promise<string[]> {
	if (!TYPES.includes(type)) throw new Error(`metrics takes one of these types: ${TYPES.join(", ")}; distinctId and query are never read`);
	const most = Number(limit);
	if (!/^\d+$/.test(limit) || most < 1 || most > MOST_ROWS) throw new Error(`--limit is a whole number from 1 to ${MOST_ROWS}`);
	const rows = (await top(clock, site, range, type, most)).map(({ value, count }) => `${value}: ${count}`);
	return [`project ${site.name}: top ${most} ${type}, ${span(clock, range)}, ${type === "event" ? "events" : "visitors"} each`, ...(rows.length === 0 ? ["no rows"] : rows)];
}

export async function pageviews(clock: Clock, { name, instance, website }: Served, range: Range, unit: "day" | "month"): Promise<string[]> {
	// A bucket is its date, `YYYY-MM-DD`, or its month, `YYYY-MM`: the start of Umami's `x`, which it writes in `timezone`.
	const width = unit === "day" ? 10 : 7;
	const buckets = new Set<string>();
	for (let at = Date.parse(range.from); at <= Date.parse(range.to); at += 86_400_000) buckets.add(new Date(at).toISOString().slice(0, width));
	// Only days can be that many: a range is at most 366 of them.
	if (buckets.size > MOST_BUCKETS) throw new Error(`${range.from} to ${range.to} is ${buckets.size} days, over the ${MOST_BUCKETS} lines pageviews prints: add --unit month`);
	const what = `website ${website}'s pageviews`;
	const answer = await get(instance, `websites/${website}/pageviews`, { ...params(clock, range), unit }, what);
	// Umami's counts by bucket. A row that fits none of them would leave its bucket 0, so it is refused.
	const series = (key: "pageviews" | "sessions") => {
		const rows = field(answer, key);
		if (!Array.isArray(rows)) throw new Error(`instance ${instance.label}: the answer for ${what} holds no list ${key}`);
		return new Map(
			rows.map((row) => {
				const [x, y] = [field(row, "x"), field(row, "y")];
				const bucket = typeof x === "string" ? x.slice(0, width) : "";
				if (!buckets.has(bucket) || typeof y !== "number") throw new Error(`instance ${instance.label}: the answer for ${what} holds a ${key} row that is not a number for a ${unit} of the range`);
				return [bucket, y];
			}),
		);
	};
	const [views, sessions] = [series("pageviews"), series("sessions")];
	return [`project ${name}: pageviews and sessions by ${unit}, ${span(clock, range)}`, ...[...buckets].map((bucket) => `${bucket}: ${views.get(bucket) ?? 0} pageviews, ${sessions.get(bucket) ?? 0} sessions`)];
}
