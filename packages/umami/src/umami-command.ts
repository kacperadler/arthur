import type { Clock } from "@arthur/core/clock";
import { field, get, type Instance, type Served, text, UUID } from "./umami-api.ts";
import { type Range, range } from "./umami-range.ts";

// `arthur umami sites` (AR0833): every website the key's user sees on each instance, its own and its teams', with the
// project that names it. `arthur umami stats` (AR0834): one project's numbers for a range of days, each with its change.
// docs/commands/umami.md. A project's agent (`agent:<p>`, a role agent `agent:<p>/<name>` too) reads its own project
// alone, so it may not list every website; inside a job the CLI refuses the command before it acts, and a job's process
// never reads the key. Only GET, and every printed line writes the key `[token]`.

export const USAGE = [
	"usage: arthur umami sites",
	"       arthur umami stats [--days <n> | --from <YYYY-MM-DD> [--to <YYYY-MM-DD>]] [--compare prev|yoy] [--project <name>]",
].join("\n");

// How many websites one call asks for, and the most `sites` prints.
const PAGE = 100;

// The flags `stats` takes, each once and with a value.
const FLAGS = ["--days", "--from", "--to", "--compare"];

// What `stats` asks for: its days as given and the period to compare with.
type Asked = { readonly days?: string; readonly from?: string; readonly to?: string; readonly compare: "prev" | "yoy" };

// Writes its output; a refusal throws one line, wrong usage is exit code 2. `main` is the project a call without
// `--project` means, `project` the one it names.
export async function umamiCommand(clock: Clock, servers: readonly Instance[], served: readonly Served[], main: string | undefined, actors: () => readonly unknown[], args: readonly string[], project: string | undefined): Promise<number> {
	const [verb, ...rest] = args;
	const asked = verb === "stats" ? flags(rest) : undefined;
	if (asked === undefined && !(verb === "sites" && rest.length === 0)) {
		console.error(USAGE);
		return 2;
	}
	// Who runs it: the owner's shell and the coordinator any project; an agent its own, refused before any request.
	const actor = String(field(actors().find((each) => field(each, "actor") !== undefined), "actor") ?? ""), agent = /^agent:([^/]+)/.exec(actor)?.[1];
	if (asked === undefined) {
		if (agent !== undefined) throw new Error(`arthur umami sites lists every website; the agent of project ${agent} may not run it: a project's agent reads its own project alone`);
		return everySite(servers, served);
	}
	const target = project ?? main ?? "";
	if (agent !== undefined && agent !== target) throw new Error(`the agent of project ${agent} may not read ${target}: a project's agent reads its own project alone`);
	const site = served.find((each) => each.name === target);
	if (site === undefined) throw new Error(`project ${target} has no umami.project({ website }) in its file: add it to projects/${target}/project.config.ts`);
	for (const line of await stats(clock, site, range(clock, asked), asked.compare)) console.log(line);
	return 0;
}

// `stats`'s words as flags; undefined for wrong usage: another word, a flag twice or without a value, `--days` with a
// date, `--to` without `--from`, or another comparison.
function flags(words: readonly string[]): Asked | undefined {
	const given = new Map<string, string>();
	for (let index = 0; index < words.length; index += 2) {
		const flag = words[index] ?? "", value = words[index + 1];
		if (!FLAGS.includes(flag) || given.has(flag) || value === undefined || value.startsWith("-")) return undefined;
		given.set(flag, value);
	}
	const [days, from, to, compare = "prev"] = FLAGS.map((flag) => given.get(flag));
	if ((days !== undefined && from !== undefined) || (to !== undefined && from === undefined) || (compare !== "prev" && compare !== "yoy")) return undefined;
	return { days, from, to, compare };
}

// What Umami counts of a range, and of the period it is compared with.
type Counts = { readonly visitors: number; readonly visits: number; readonly pageviews: number; readonly bounces: number; readonly totaltime: number };

// The header and a line per number, each with its change against the comparison period Umami answers beside it.
async function stats(clock: Clock, { name, instance, website }: Served, { from, to, startAt, endAt }: Range, compare: "prev" | "yoy"): Promise<string[]> {
	const what = `website ${website}'s stats`;
	const answer = await get(instance, `websites/${website}/stats`, { startAt: String(startAt), endAt: String(endAt), timezone: clock.timeZone, compare }, what);
	const counts = (of: unknown): Counts => {
		const number = (key: string) => {
			const value = field(of, key);
			if (typeof value !== "number") throw new Error(`instance ${instance.label}: the answer for ${what} holds no number ${key}`);
			return value;
		};
		return { visitors: number("visitors"), visits: number("visits"), pageviews: number("pageviews"), bounces: number("bounces"), totaltime: number("totaltime") };
	};
	const [now, before] = [counts(answer), counts(field(answer, "comparison"))];
	const line = (label: string, value: (of: Counts) => number | undefined, show: (value: number) => string = String) => {
		const [current, earlier] = [value(now), value(before)];
		return `${label}: ${current === undefined ? "n/a" : show(current)} (${change(current, earlier)})`;
	};
	// Per visit, so none without visits.
	const perVisit = (key: "bounces" | "totaltime") => (of: Counts) => (of.visits === 0 ? undefined : of[key] / of.visits);
	return [
		`project ${name}: ${from} to ${to}${to === clock.local().date ? " so far" : ""} (${clock.timeZone}), each change against ${compare === "prev" ? "the previous period" : "the same period a year before"}`,
		line("visitors", (of) => of.visitors),
		line("visits", (of) => of.visits),
		line("pageviews", (of) => of.pageviews),
		line("bounce rate", perVisit("bounces"), (rate) => `${Math.round(rate * 100)}%`),
		line("average visit length", perVisit("totaltime"), duration),
	];
}

// In percent of the earlier value; `n/a` when there is nothing to divide by.
function change(current: number | undefined, earlier: number | undefined): string {
	if (current === undefined || earlier === undefined || earlier === 0) return "n/a";
	const percent = Math.round(((current - earlier) / earlier) * 100);
	return `${percent > 0 ? "+" : ""}${percent}%`;
}

function duration(seconds: number): string {
	const whole = Math.round(seconds);
	return whole < 60 ? `${whole}s` : `${Math.floor(whole / 60)}m ${whole % 60}s`;
}

async function everySite(servers: readonly Instance[], served: readonly Served[]): Promise<number> {
	let code = 0;
	for (const [index, instance] of servers.entries()) {
		console.log(`${index > 0 ? "\n" : ""}instance ${instance.label}`);
		try {
			for (const line of await sites(instance, served)) console.log(line);
		} catch (error) {
			console.error((error as Error).message);
			code = 1;
		}
	}
	return code;
}

// The websites of the key's user (`includeTeams`: those of the teams it owns or manages) and of each team it is a member
// of, each once, by name: `<id> <name> (<domain>): <project>`; past `PAGE`, how many more Umami counted.
async function sites(instance: Instance, served: readonly Served[]): Promise<string[]> {
	const query = { pageSize: String(PAGE) };
	const own = await get(instance, "websites", { includeTeams: "1", ...query }, "the websites");
	// v3.4.1's includeTeams leaves out the teams the user is only a member of: a view-only user sees those through each team.
	const teams = list(await get(instance, "me/teams", query, "the key's teams")).map((team) => field(team, "id"));
	const ids = teams.filter((id): id is string => typeof id === "string" && UUID.test(id));
	const pages = [own, ...(await Promise.all(ids.map((id) => get(instance, `teams/${id}/websites`, query, `team ${id}'s websites`))))];
	const found = new Map<string, unknown>();
	let more = 0;
	for (const page of pages) {
		const data = list(page);
		for (const site of data) if (!found.has(text(field(site, "id"), instance.token))) found.set(text(field(site, "id"), instance.token), site);
		const count = field(page, "count");
		more += typeof count === "number" && count > data.length ? count - data.length : 0;
	}
	if (found.size === 0 && more === 0) return ["no websites"];
	const lines = [...found].map(([id, site]) => {
		const names = served.filter((each) => each.instance === instance && each.website.toLowerCase() === id.toLowerCase()).map((each) => each.name);
		const [name, domain] = [text(field(site, "name"), instance.token), text(field(site, "domain"), instance.token)];
		return { name, line: `${id} ${name} (${domain}): ${names.length === 0 ? "no project" : `project ${names.join(", ")}`}` };
	});
	const shown = lines.toSorted((a, b) => a.name.localeCompare(b.name)).slice(0, PAGE);
	more += lines.length - shown.length;
	return [...shown.map((each) => each.line), ...(more > 0 ? [`and ${more} more`] : [])];
}

function list(page: unknown): readonly unknown[] {
	const data = field(page, "data");
	return Array.isArray(data) ? data : [];
}
