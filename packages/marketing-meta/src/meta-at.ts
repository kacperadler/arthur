// `arthur meta schedule --at` (spec/roadmap.md, entry 123): the time the owner names, as an instant.

// `--at` as an instant: `YYYY-MM-DDTHH:MM` read as a wall clock in `timeZone`, else an ISO time with an explicit
// offset; undefined for anything else. A wall time a DST jump skips lands where the zone's clock next shows it.
export function instantOf(at: string, timeZone: string): Date | undefined {
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at)) {
		const parsed = Date.parse(at);
		return /(Z|[+-]\d{2}:?\d{2})$/.test(at) && !Number.isNaN(parsed) ? new Date(parsed) : undefined;
	}
	const target = Date.parse(`${at}:00Z`);
	// V8 rolls an impossible day (February 30) over into March: only a date that reads back as written counts.
	if (Number.isNaN(target) || new Date(target).toISOString().slice(0, 16) !== at) return undefined;
	// The instant whose wall clock shows `at`: the zone's offset at a first guess, then corrected once.
	const guess = target - (wall(target, timeZone) - target);
	return new Date(target - (wall(guess, timeZone) - guess));
}

// The wall clock of `timeZone` at `at`, written as if it were UTC: its difference to `at` is the zone's offset then.
function wall(at: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat("en-US", { timeZone, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(at));
	const of = (type: string) => Number(parts.find((part) => part.type === type)?.value);
	return Date.UTC(of("year"), of("month") - 1, of("day"), of("hour") % 24, of("minute"), of("second"));
}
