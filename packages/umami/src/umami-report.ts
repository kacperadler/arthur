import type { Clock } from "@arthur/core/clock";
import type { Served } from "./umami-api.ts";
import { lastWeek, type Range, span } from "./umami-range.ts";
import { change, counts, top } from "./umami-reads.ts";

// `arthur umami report` (AR0836): one line per project, its last whole week against the week before. Code does the
// arithmetic alone; why a number moved is the reader's to judge. docs/commands/umami.md, "report".

// DROP: visitors fell by this many percent or more, from at least this many the week before.
const DROP_PERCENT = 30;
const DROP_FROM = 50;

// A project whose calls fail has its error line in its place, the others still print, and the code is 1.
export async function report(clock: Clock, served: readonly Served[]): Promise<number> {
	if (served.length === 0) {
		console.log("no project has umami.project({ website }) in its file");
		return 0;
	}
	const week = lastWeek(clock);
	const results = await Promise.allSettled(served.map((site) => line(clock, site, week)));
	console.log(`${span(clock, week)}, each change against the week before`);
	let code = 0;
	for (const [index, result] of results.entries()) {
		if (result.status === "fulfilled") console.log(result.value);
		else {
			// The reason is what `line` threw: the one-line error of `get`, `counts` or `top`.
			const failed: Error = result.reason;
			console.error(`${served[index]?.name}: ${failed.message}`);
			code = 1;
		}
	}
	return code;
}

async function line(clock: Clock, site: Served, week: Range): Promise<string> {
	const [[now, before], ...tops] = await Promise.all([counts(clock, site, week, "prev"), top(clock, site, week, "path", 1), top(clock, site, week, "referrer", 1)]);
	// No visitor after some is a tracker that may be gone, which says more than the fall it also is.
	const flag =
		now.visitors === 0 && before.visitors > 0 ? "NO DATA, "
		: before.visitors >= DROP_FROM && (before.visitors - now.visitors) * 100 >= before.visitors * DROP_PERCENT ? "DROP, "
		: "";
	const [page, referrer] = tops.map(([row]) => (row === undefined ? "none" : `${row.value} (${row.count})`));
	return `${site.name}: ${flag}visitors ${now.visitors} (${change(now.visitors, before.visitors)}), pageviews ${now.pageviews} (${change(now.pageviews, before.pageviews)}), top page ${page}, top referrer ${referrer}`;
}
