import { type Clock, clock } from "@arthur/core/clock";

// The days `arthur umami stats`, `metrics` and `pageviews` read (AR0834), and `report`'s week: whole days of `core.timeZone`, sent as Umami's
// `startAt` and `endAt` in ms, both inclusive: docs/commands/umami.md, "Ranges". A refusal is one line and never repeats
// the word given.

export type Range = { readonly from: string; readonly to: string; readonly startAt: number; readonly endAt: number };

const DAY = 86_400_000;
const DEFAULT_DAYS = 7;
const MOST_DAYS = 366;

// `--days`, or `--from` and `--to`, as the call gave them; neither is the last 7 whole days up to yesterday.
export function range(time: Clock, { days, from, to }: { readonly days?: string; readonly from?: string; readonly to?: string }): Range {
	const today = time.local().date;
	if (days !== undefined && !(/^\d+$/.test(days) && Number(days) >= 1 && Number(days) <= MOST_DAYS)) throw new Error(`--days is a whole number from 1 to ${MOST_DAYS}`);
	const count = Number(days ?? DEFAULT_DAYS);
	const first = from === undefined ? shift(today, -count) : day("--from", from);
	const last = to === undefined ? shift(today, -1) : day("--to", to);
	if (first > today || last > today) throw new Error(`${first > today ? "--from" : "--to"} is in the future: today is ${today} in ${time.timeZone}`);
	if (first > last) throw new Error(to === undefined ? `a range without --to ends yesterday, before --from ${first}: add --to ${today} to read today so far` : `--from ${first} is after --to ${last}`);
	if ((Date.parse(last) - Date.parse(first)) / DAY >= MOST_DAYS) throw new Error(`${first} to ${last} is over ${MOST_DAYS} days: give a later --from or an earlier --to`);
	// A range that ends today ends now, so Umami compares it with a period as long as the part that has passed.
	const endAt = Math.min(start(shift(last, 1), time.timeZone) - 1, time.now().getTime());
	return { from: first, to: last, startAt: start(first, time.timeZone), endAt };
}

// The last whole week, Monday to Sunday, before today in `core.timeZone`: what `report` reads (AR0836).
export function lastWeek(time: Clock): Range {
	const today = time.local().date;
	// getUTCDay counts from Sunday, 0.
	const monday = shift(today, -((new Date(today).getUTCDay() + 6) % 7));
	return range(time, { from: shift(monday, -7), to: shift(monday, -1) });
}

// The query that asks Umami for a range.
export const params = (time: Clock, { startAt, endAt }: Range) => ({ startAt: String(startAt), endAt: String(endAt), timezone: time.timeZone });

// The range as a header says it; one that ends today is not over.
export const span = (time: Clock, { from, to }: Range) => `${from} to ${to}${to === time.local().date ? " so far" : ""} (${time.timeZone})`;

const shift = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

// V8 rolls February 30 over into March, so only a date that reads back as written counts; before 1970 no site has visits.
function day(flag: string, value: string): string {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)) || shift(value, 0) !== value || value < "1970-01-01") throw new Error(`${flag} is a date YYYY-MM-DD, from 1970-01-01 on`);
	return value;
}

// The first instant of `date` in `timeZone`: its midnight, or where the clock lands when a DST jump skips it. The core's
// clock gives the next "00:00" after an instant; no zone is a whole day ahead of UTC, so the day before at 00:00 UTC is
// before `date` everywhere.
function start(date: string, timeZone: string): number {
	let at = Date.parse(date) - DAY;
	const zone = clock(timeZone, undefined, () => new Date(at));
	while (zone.local(new Date(at)).date < date) at = zone.next("00:00").getTime();
	return at;
}
