import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fileURLToPath } from "node:url";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { cutReport } from "../src/ads-send.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ACCOUNT, ADS_TOKEN, type FakeInsight, fakeGraph, graphError, PAGE, PAGE_TOKEN, TOKEN } from "./fake-graph.ts";

// `arthur meta ads report`, `/ads` and the daily report on the fake host, against the fake Marketing API
// (spec/roadmap.md, entry 129): each ad's verdict within its ad set, the proposals with their commands, and nothing
// changed on Meta. docs/commands/meta.md, "The report". No test reaches the real Meta API.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN, ARTHUR_MARKETING_META_ADS_TOKEN: ADS_TOKEN, ARTHUR_MARKETING_META_CLIENT_TOKEN: TOKEN };
const PATH = "marketing/ads/spring.json";

// One ad's numbers since the start: PLN, its sign-ups, Meta's results (landing page views) and link clicks, the days it
// was delivered on (from 2026-12-20) and `idle` days Meta lists with no impression.
type Ad = { spend?: number; signups?: number; results?: number; clicks?: number; reach?: number; impressions?: number; days?: number; idle?: number; frequency?: string; ctr?: string };
type Sets = Record<string, { budget?: { total: number } | { daily: number }; optimize?: string; ads: Record<string, Ad> }>;

type Setup = { readonly byMeta?: boolean; readonly start?: boolean; readonly cap?: number; readonly now?: string; readonly reportAt?: string; readonly objective?: string; readonly script?: string; readonly schedule?: boolean };

type Entry = { readonly id: string; readonly at: string; readonly option: string; readonly run: () => Promise<void> };

// The plugin on the fake host, `shop`'s campaign `spring` of these ad sets created (and started) on the fake Meta, its
// numbers Meta's; `set` changes the numbers, `effective` and `account` are Meta's too. `client` is a project with ads on
// an instance without an ads token, `bare` one without ads.
async function load(t: TestContext, sets: Sets, { byMeta = false, start = true, cap = 600, now = "2026-12-23T12:00:00Z", reportAt, objective = "OUTCOME_TRAFFIC", script = 'process.stdout.write(require("node:fs").readFileSync("counts.json"))', schedule = true }: Setup = {}) {
	const insights: FakeInsight[] = [];
	const effective: Record<string, string> = {};
	const account = { ...ACCOUNT };
	const graph = await fakeGraph(t, { insights, effective, account });
	const checkout = temporaryFolder();
	mkdirSync(join(checkout, "marketing", "ads"), { recursive: true });
	writeFileSync(join(checkout, "marketing", "ads", "a1.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
	writeFileSync(join(checkout, "signups.cjs"), script);
	const brief = {
		name: "spring",
		objective,
		special: [],
		start: "2026-12-20",
		end: "2027-01-03",
		adSets: Object.entries(sets).map(([name, { budget = { total: 200 }, optimize = "LANDING_PAGE_VIEWS" }]) => ({ name, budget, optimize, places: { countries: ["PL"] }, age: [18, 65], placements: "auto" })),
		ads: Object.entries(sets).flatMap(([adSet, { ads }]) => Object.keys(ads).map((name) => ({ name, adSet, text: "Spring sale", picture: "marketing/ads/a1.jpg", link: "https://acme.example/" }))),
	};
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN" }, { name: "client", tokenEnv: "ARTHUR_MARKETING_META_CLIENT_TOKEN" }], apiUrl: graph.url, ...(reportAt === undefined ? {} : { ads: { reportAt } }) });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	const ads = { account: ACCOUNT.id, capPerCampaign: cap, payor: "Acme sp. z o.o.", beneficiary: "Acme", ...(byMeta ? {} : { outcomes: ["node", "signups.cjs"] }) };
	// The other projects live elsewhere, so a report that runs `outcomes` in the wrong checkout finds no script.
	const elsewhere = temporaryFolder();
	fake.provide("projects", () => [
		{ name: "shop", prefix: "SH", path: checkout, pieces: marketingMeta.project({ page: PAGE.id, ads }) },
		{ name: "client", prefix: "CL", path: elsewhere, pieces: marketingMeta.project({ instance: "client", page: PAGE.id, ads }) },
		{ name: "bare", prefix: "BA", path: elsewhere, pieces: marketingMeta.project({ page: PAGE.id }) },
	]);
	fake.provide("decision.owner", () => "");
	fake.provide("chat.project", ({ place }: { place?: string }) => place);
	const entries: Entry[] = [];
	if (schedule) fake.provide("schedule.register", (_plugin: string, list: Entry[]) => void entries.push(...list));
	fake.setNow(new Date("2026-12-23T12:00:00Z"));
	await fake.setup(plugin);
	const command = (name: string) => fake.commands.find((each) => each.name === name);
	const call = async (name: string, args: readonly string[], project = "shop") => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command(name)?.run({ args, project });
			return { code, lines: logs, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	const set = (next: Sets) => {
		insights.length = 0;
		const counts: Record<string, number> = {};
		for (const [ad, numbers] of Object.values(next).flatMap(({ ads }) => Object.entries(ads))) {
			const { spend = 0, signups = 0, results = 0, clicks = 0, days = 3, idle = 0, impressions = days === 0 ? 0 : 1000, frequency = "1", ctr = "1" } = numbers;
			counts[ad] = signups;
			const none = { ad, spend: "0", reach: "1", frequency: "1", inline_link_clicks: "0", inline_link_click_ctr: "1" };
			for (let day = 0; day < days + idle; day++) insights.push({ ...none, date: `2026-12-2${day}`, impressions: day < days ? "1" : "0" });
			if (impressions > 0 || spend > 0) insights.push({ ...none, spend: spend.toFixed(2), impressions: String(impressions), reach: String(numbers.reach ?? impressions), frequency, inline_link_click_ctr: ctr, actions: [{ action_type: "link_click", value: String(clicks) }, { action_type: "landing_page_view", value: String(results) }] });
		}
		writeFileSync(join(checkout, "counts.json"), JSON.stringify(counts));
	};
	writeFileSync(join(checkout, PATH), JSON.stringify(brief));
	assert.equal((await call("meta", ["ads", "create", PATH])).code, 0);
	if (start) assert.equal((await call("meta", ["ads", "start", "spring", "--decision", "SH-D0"])).code, 0);
	set(sets);
	fake.setNow(new Date(now));
	graph.seen.length = 0;
	const report = async (...words: string[]) => (await call("meta", ["ads", "report", ...words])).lines;
	const sent = () => fake.emitted.filter((event) => event.name === "coordinator-message").map((event) => event.data as { text: string; project: string });
	const record = (name: string) => join(fake.host.folder, "ads", "shop", name, "campaign.json");
	return { graph, fake, call, report, set, effective, account, entries, sent, command, checkout, record };
}

// Each ad's verdict and reason, by its name.
const verdicts = (lines: readonly string[]) => Object.fromEntries(lines.flatMap((line) => {
	const [, name, said] = /^- ad (\S+) \(\w+\): (.*?); spend /.exec(line) ?? [];
	return name === undefined ? [] : [[name, said]];
}));

// The lines under `proposals:`, or the `proposals: none` line.
const proposed = (lines: readonly string[]) => {
	const at = lines.indexOf("proposals:");
	if (at < 0) return lines.filter((line) => line.startsWith("proposals: "));
	const end = lines.findIndex((line, index) => index > at && line.startsWith("ad set "));
	return lines.slice(at + 1, end);
};

const HEAD = "campaign shop/spring: since 2026-12-20, through 2026-12-23 (Europe/Warsaw)";
const THREE = { warsaw: { ads: { a1: { spend: 32, signups: 8 }, a2: { spend: 160, signups: 10 }, a3: { spend: 100, signups: 10 } } } };

test("ads report prints each ad's verdict in its ad set and the proposal with its reason and exact command, and only reads", async (t) => {
	const { graph, report } = await load(t, THREE);
	assert.deepEqual(await report("spring"), [
		`${HEAD}, spent 292 PLN of its cap of 600 PLN (capPerCampaign)`,
		"proposals:",
		"- pause ad a2 of ad set warsaw: cost per sign-up 16 PLN, 1.60 times the ad set's median 10 PLN",
		"  arthur meta ads pause spring a2 --project shop",
		"ad set warsaw:",
		"- ad a1 (ACTIVE): good: cost per sign-up 4 PLN, 0.40 times the ad set's median 10 PLN; spend 32 PLN, impressions 1000, days of delivery 3, sign-ups 8",
		"- ad a2 (ACTIVE): weak: cost per sign-up 16 PLN, 1.60 times the ad set's median 10 PLN; spend 160 PLN, impressions 1000, days of delivery 3, sign-ups 10",
		"- ad a3 (ACTIVE): middling: cost per sign-up 10 PLN, 1.00 times the ad set's median 10 PLN; spend 100 PLN, impressions 1000, days of delivery 3, sign-ups 10",
	]);
	assert.deepEqual(graph.seen.filter(({ method }) => method !== "GET"), [], "nothing is changed on Meta");
	const daily = graph.seen.find(({ query }) => query.time_increment === "1")?.query.time_range;
	assert.equal(daily, '{"since":"2026-12-20","until":"2026-12-23"}', "every day since the start is read, so days of delivery are counted");
});

test("an ad is too early below 3 days of delivery, 1000 impressions or twice its ad set's cost per sign-up, each at its limit", async (t) => {
	const sets = (x: Ad) => ({ warsaw: { ads: { base: { spend: 180, signups: 20 }, x } } });
	const { report, set } = await load(t, sets({}));
	const WEAK = "weak: no sign-up after 20 PLN, while the ad set pays 10 PLN per sign-up";
	const rows: [Ad, string][] = [
		[{ spend: 20 }, WEAK],
		[{ spend: 19.99 }, "too early: needs 0.01 PLN more spend"],
		[{ spend: 20, days: 2 }, "too early: needs 1 more day of delivery"],
		[{ spend: 20, days: 2, idle: 2 }, "too early: needs 1 more day of delivery"],
		[{ spend: 20, impressions: 999 }, "too early: needs 1 more impression"],
		[{ spend: 20, impressions: 1000 }, WEAK],
		[{ spend: 0, days: 0 }, "too early: needs 3 more days of delivery, 1000 more impressions, 18 PLN more spend"],
	];
	for (const [x, said] of rows) {
		set(sets(x));
		const lines = await report("spring");
		assert.equal(verdicts(lines).x, said, JSON.stringify(x));
		assert.equal(verdicts(lines).base, said === WEAK ? "middling: cost per sign-up 9 PLN, 1.00 times the ad set's median 9 PLN" : "no comparison: no other ad of its ad set has enough data yet", JSON.stringify(x));
	}
	// Without one sign-up in the ad set there is no cost to measure by.
	set({ warsaw: { ads: { base: { spend: 180 }, x: { spend: 20 } } } });
	const none = await report("spring");
	assert.equal(verdicts(none).base, "too early: needs a sign-up in its ad set, without which there is no cost per sign-up");
	assert.deepEqual(proposed(none), ["proposals: none"], "every ad too early");
});

test("good is at most 0.8 times the ad set's median and weak at least 1.5 times it, the median of an even or an odd count; an ad with no sign-up is not in it", async (t) => {
	const sets = (spends: Record<string, number>, signups: (name: string) => number = () => 10) => ({ warsaw: { ads: Object.fromEntries(Object.entries(spends).map(([name, spend]) => [name, { spend, signups: signups(name) }])) } });
	const { report, set } = await load(t, sets({ a: 80, b: 90, c: 110, d: 150 }));
	const words = async () => Object.values(verdicts(await report("spring"))).map((said) => said?.split(":")[0]);
	assert.deepEqual(await words(), ["good", "middling", "middling", "weak"]);
	set(sets({ a: 80.01, b: 90, c: 110, d: 149.99 }));
	assert.deepEqual(await words(), ["middling", "middling", "middling", "middling"]);
	set(sets({ a: 80, b: 100, c: 150, d: 100 }, (name) => (name === "d" ? 0 : 10)));
	assert.deepEqual(await words(), ["good", "middling", "weak", "weak"], "three costs, their median 10; d's none would make it 12.5");
	// A dear ad with one sign-up is in the median: 10 and 40 make it 25; without it a would be middling.
	set(sets({ a: 100, c: 40 }, (name) => (name === "c" ? 1 : 10)));
	assert.deepEqual((await words()).filter((word) => word !== "too early"), ["good", "weak"]);
});

test("a frequency above 3 and a click-through rate below 0.5% are noted on an ad that delivered, at their limits", async (t) => {
	const sets = (a: Ad, b: Ad) => ({ warsaw: { ads: { a, b } } });
	const { report, set } = await load(t, sets({}, {}));
	const notes = async () => (await report("spring")).filter((line) => line.startsWith("- ad ")).map((line) => line.split("; ").slice(2 + (line.includes(", sign-ups") ? 0 : 1)));
	set(sets({ frequency: "3", ctr: "0.5" }, { frequency: "3.014", ctr: "0.494" }));
	assert.deepEqual(await notes(), [[], ["seen too often (frequency 3.01)", "CTR 0.49%, below 0.5%"]]);
	set(sets({ frequency: "9", ctr: "0", days: 0 }, {}));
	assert.deepEqual((await notes())[0], [], "nothing delivered, nothing to note");
});

test("an ad set with one ad is not compared and gets a new ad proposed; a campaign with no running ad gets no pause, ad or move", async (t) => {
	const { report, effective } = await load(t, { warsaw: { ads: { a1: { spend: 500, signups: 0 } } } });
	const lines = await report("spring");
	assert.deepEqual(verdicts(lines), { a1: "no comparison: the only ad of its ad set" });
	assert.deepEqual(proposed(lines), [
		"- a new ad in ad set warsaw: 1 running ad, with nothing running beside it to compare; write its text or take a new picture",
		"  arthur meta ads add spring warsaw --name <n> --text-file <f> --picture <jpeg> --link <url> --project shop",
	]);
	effective.a1 = "PAUSED";
	const paused = await report("spring");
	assert.equal(paused[1], "no running ad: nothing to pause or move");
	assert.deepEqual(proposed(paused), ["proposals: none"]);
});

test("pause takes the worst weak running ads first and never the last; a paused or a good ad is left, and no resume is proposed", async (t) => {
	// a1 and a2 spent with no sign-up, a3 is dear, a4 brings them all.
	const sets = { warsaw: { ads: { a1: { spend: 100 }, a2: { spend: 150 }, a3: { spend: 90, signups: 2 }, a4: { spend: 100, signups: 20 } } } };
	const { report, effective } = await load(t, sets);
	const commands = async () => proposed(await report("spring")).filter((line) => line.startsWith("  arthur meta ads pause "));
	assert.deepEqual(await commands(), ["a2", "a1", "a3"].map((ad) => `  arthur meta ads pause spring ${ad} --project shop`), "no sign-up is the worst, the dearer first");
	assert.deepEqual(proposed(await report("spring")).slice(-2), [
		"- a new ad in ad set warsaw: 4 running ads, 1 after the pauses; write its text or take a new picture",
		"  arthur meta ads add spring warsaw --name <n> --text-file <f> --picture <jpeg> --link <url> --project shop",
	]);
	effective.a4 = "PAUSED";
	assert.deepEqual(await commands(), ["a2", "a1"].map((ad) => `  arthur meta ads pause spring ${ad} --project shop`), "a3, the best running one, stays");
	effective.a1 = "PAUSED";
	effective.a3 = "PENDING_REVIEW";
	const one = await report("spring");
	assert.deepEqual(proposed(one).filter((line) => line.startsWith("  ")), ["  arthur meta ads add spring warsaw --name <n> --text-file <f> --picture <jpeg> --link <url> --project shop"], "the one running ad is weak and stays");
	assert.doesNotMatch(one.join("\n"), /resume/);
});

test("the dearest weak ad goes first by its cost per sign-up, not its spend, and decides which of two weak ads stays", async (t) => {
	// a1 spends less than a2 and pays 45 PLN a sign-up to its 30; the three others pay 5.
	const cheap = { spend: 50, signups: 10 };
	const sets = (a1: Ad, a2: Ad) => ({ warsaw: { ads: { a1, a2, a3: cheap, a4: cheap, a5: cheap } } });
	const { report, set, effective } = await load(t, sets({ spend: 90, signups: 2 }, { spend: 150, signups: 5 }));
	const paused = async () => proposed(await report("spring")).filter((line) => line.startsWith("  arthur meta ads pause ")).map((line) => line.split(" ")[7]);
	assert.deepEqual(await paused(), ["a1", "a2"]);
	// One sign-up is a cost like any other, not none: a1 pays 45 PLN, a2 50.
	set(sets({ spend: 45, signups: 1 }, { spend: 150, signups: 3 }));
	assert.deepEqual(await paused(), ["a2", "a1"]);
	set(sets({ spend: 90, signups: 2 }, { spend: 150, signups: 5 }));
	effective.a3 = effective.a4 = effective.a5 = "PAUSED";
	assert.deepEqual(await paused(), ["a1"], "a2, the cheaper of the two running, stays");
	assert.ok(proposed(await report("spring")).includes("- a new ad in ad set warsaw: 2 running ads, 1 after the pause; write its text or take a new picture"));
});

test("the campaign is proposed to end, alone, when every judged ad is weak or it spent its cap", async (t) => {
	// a3's sign-ups give the ad set a cost, on one day of delivery: too early itself.
	const weak = { warsaw: { ads: { a1: { spend: 100 }, a2: { spend: 100 }, a3: { spend: 1, signups: 10, days: 1 } } } };
	const { report, set } = await load(t, weak);
	assert.deepEqual(proposed(await report("spring")), ["- end the campaign: every judged ad is weak (2 judged of its 3)", "  arthur meta ads end spring --project shop"]);
	set({ warsaw: { ads: { ...weak.warsaw.ads, a2: { spend: 100, signups: 10 } } } });
	assert.doesNotMatch((await report("spring")).join("\n"), /ads end/);
	// One judged ad is enough: a2 is too early.
	set({ warsaw: { ads: { a1: { spend: 100 }, a2: { spend: 1, signups: 10, days: 1 }, a3: { spend: 0, days: 0 } } } });
	assert.deepEqual(proposed(await report("spring")), ["- end the campaign: every judged ad is weak (1 judged of its 3)", "  arthur meta ads end spring --project shop"]);
	const spent = (spend: number) => ({ warsaw: { ads: { a1: { spend, signups: 60 }, a2: { spend: 0, days: 0 }, a3: { spend: 0, days: 0 } } } });
	set(spent(600));
	assert.deepEqual(proposed(await report("spring")), ["- end the campaign: it spent 600 PLN, its cap of 600 PLN (capPerCampaign) or more", "  arthur meta ads end spring --project shop"]);
	set(spent(599.99));
	assert.doesNotMatch((await report("spring")).join("\n"), /ads end/);
});

test("with Meta's spend_cap under capPerCampaign the campaign line and the end proposal go by Meta's limit, and say so", async (t) => {
	const spent = (spend: number) => ({ warsaw: { ads: { a1: { spend, signups: 60 }, a2: { spend: 0, days: 0 } } } });
	const { report, set, graph, record } = await load(t, spent(500));
	const { ids } = JSON.parse(readFileSync(record("spring"), "utf8")) as { ids: { campaign: string } };
	// Meta's spend_cap as it was set at creation, lower than the piece's cap of 600 raised since.
	const form = new FormData();
	form.set("spend_cap", "50000");
	await fetch(`${graph.url}/${ids.campaign}`, { method: "POST", headers: { Authorization: `Bearer ${ADS_TOKEN}` }, body: form });
	const limit = "the 500 PLN Meta stops it at (spend_cap, set when the campaign was created)";
	const lines = await report("spring");
	assert.equal(lines[0], `${HEAD}, spent 500 PLN of ${limit}`);
	assert.deepEqual(proposed(lines), [`- end the campaign: it spent 500 PLN, ${limit} or more`, "  arthur meta ads end spring --project shop"]);
	set(spent(499.99));
	assert.doesNotMatch((await report("spring")).join("\n"), /ads end/);
});

// Two ad sets of two ads each: warsaw at 10 PLN a sign-up, krakow at `dear` / 6 PLN, spending `dear` PLN.
const pair = (dear = 90, warsaw: Sets[string]["budget"] = { total: 200 }, krakow: Sets[string]["budget"] = { total: 300 }): Sets => ({
	warsaw: { budget: warsaw, ads: { a1: { spend: 50, signups: 5, results: 5 }, a2: { spend: 50, signups: 5, results: 5 } } },
	krakow: { budget: krakow, ads: { b1: { spend: dear / 2, signups: 3, results: 3 }, b2: { spend: dear - dear / 2, signups: 3, results: 3 } } },
});
const budgets = (lines: readonly string[]) => lines.filter((line) => line.startsWith("  arthur meta ads budget "));

test("20% of the dearer ad set's remaining total budget moves to the cheaper at two thirds of its cost or less, the lower first, the total unchanged", async (t) => {
	const { report, set } = await load(t, pair());
	assert.deepEqual(proposed(await report("spring")), [
		"- move budget from ad set krakow to warsaw: cost per sign-up 10 PLN in warsaw against 15 PLN in krakow; 42 PLN of the 210 PLN krakow has left (20%), the total unchanged: krakow's total budget 300 PLN to 258 PLN, then warsaw's total budget 200 PLN to 242 PLN, in this order",
		"  arthur meta ads budget spring krakow 258 --project shop",
		"  arthur meta ads budget spring warsaw 242 --project shop",
	]);
	set(pair(89.99));
	assert.deepEqual(budgets(await report("spring")), [], "14.998 PLN against 10 is more than two thirds");
	// An ad set whose ads lack data, one with no sign-up, and one with no running ad, move nothing.
	const lacking = pair();
	set({ ...lacking, warsaw: { ads: { a1: { spend: 50, signups: 5, days: 2 }, a2: { spend: 50, signups: 5, days: 2 } } } });
	assert.deepEqual(budgets(await report("spring")), []);
	set({ ...lacking, krakow: { ads: { b1: { spend: 45 }, b2: { spend: 45 } } } });
	assert.deepEqual(budgets(await report("spring")), []);
	// One ad with enough data is enough for its ad set.
	set({ ...lacking, warsaw: { ads: { a1: { spend: 50, signups: 5 }, a2: { spend: 50, signups: 5, days: 2 } } } });
	assert.equal(budgets(await report("spring")).length, 2);
});

test("an ad set left with one running ad still takes part in a budget move, and one with none does not call the campaign stopped", async (t) => {
	const { report, effective } = await load(t, pair());
	effective.a2 = "PAUSED";
	assert.deepEqual(budgets(await report("spring")), ["  arthur meta ads budget spring krakow 258 --project shop", "  arthur meta ads budget spring warsaw 242 --project shop"]);
	// Each ad set has a paused ad and one still runs; then krakow has none and warsaw still runs.
	for (const ad of ["b2", "b1"]) {
		effective[ad] = "PAUSED";
		assert.doesNotMatch((await report("spring")).join("\n"), /no running ad/);
	}
});

test("one budget move a report, from the dearest ad set to the cheapest, and only between ad sets that keep a running ad", async (t) => {
	// Listed neither cheapest nor dearest first.
	const { warsaw, krakow } = pair(90, { total: 200 }, { total: 150 }) as Record<"warsaw" | "krakow", Sets[string]>;
	const three: Sets = { krakow, gdansk: { budget: { total: 250 }, ads: { c1: { spend: 100, signups: 5 }, c2: { spend: 100, signups: 5 } } }, warsaw };
	const { report, effective } = await load(t, three);
	// warsaw 10, krakow 15, gdansk 20 PLN a sign-up.
	const moved = async () => budgets(await report("spring")).map((line) => line.split(" ").slice(6, 8).join(" "));
	assert.deepEqual(await moved(), ["spring gdansk", "spring warsaw"]);
	effective.c1 = "PAUSED";
	effective.c2 = "PAUSED";
	assert.deepEqual(await moved(), ["spring krakow", "spring warsaw"]);
	effective.b1 = "PAUSED";
	effective.b2 = "PAUSED";
	assert.deepEqual(await moved(), []);
});

test("a daily budget moves whole units a day over the days left, and what ads budget or Meta would refuse is not proposed", async (t) => {
	// 11 days left: 23 December noon to 3 January.
	const daily = pair(90, { daily: 10 }, { daily: 20 });
	const loaded = await load(t, daily, { cap: 520 });
	assert.deepEqual(budgets(await loaded.report("spring")), ["  arthur meta ads budget spring krakow 16 --project shop", "  arthur meta ads budget spring warsaw 14 --project shop"]);
	assert.match((await loaded.report("spring")).join("\n"), /44 PLN of the 220 PLN krakow has left \(20%\), the total unchanged: krakow's daily budget 20 PLN to 16 PLN, then warsaw's daily budget 10 PLN to 14 PLN/);
	loaded.account.min_daily_budget = 1600;
	assert.equal(budgets(await loaded.report("spring")).length, 2);
	loaded.account.min_daily_budget = 1601;
	assert.deepEqual(budgets(await loaded.report("spring")), [], "krakow's 16 PLN a day is under the account's minimum");
	// A total budget's daily share: krakow's 258 PLN over its 14 days is 18.43 PLN.
	const total = await load(t, pair());
	total.account.min_daily_budget = 1843;
	assert.equal(budgets(await total.report("spring")).length, 2);
	total.account.min_daily_budget = 1844;
	assert.deepEqual(budgets(await total.report("spring")), [], "krakow's total would be under the account's minimum a day");
});

test("a move is not proposed over the cap as ads budget counts it, nor a total budget under 110% of what its ad set spent", async (t) => {
	// 190 PLN spent, then 14 and 16 PLN a day for 11 days: 520 PLN.
	const { report } = await load(t, pair(90, { daily: 10 }, { daily: 20 }), { cap: 519 });
	assert.deepEqual(budgets(await report("spring")), []);
	// krakow spent 90 of 101 PLN: 20% of the rest would leave 98.8 PLN, under 99; of 102, 99.6.
	const low = await load(t, pair(90, { total: 200 }, { total: 101 }));
	assert.deepEqual(budgets(await low.report("spring")), []);
	const enough = await load(t, pair(90, { total: 200 }, { total: 102 }));
	assert.deepEqual(budgets(await enough.report("spring")), ["  arthur meta ads budget spring krakow 99.6 --project shop", "  arthur meta ads budget spring warsaw 202.4 --project shop"]);
	// Exactly 110% of the 90 spent is still proposed: of 101.25, 99; of 101.23, 98.99 is not.
	const exact = await load(t, pair(90, { total: 200 }, { total: 101.25 }));
	assert.deepEqual(budgets(await exact.report("spring")), ["  arthur meta ads budget spring krakow 99 --project shop", "  arthur meta ads budget spring warsaw 202.25 --project shop"]);
	const under = await load(t, pair(90, { total: 200 }, { total: 101.23 }));
	assert.deepEqual(budgets(await under.report("spring")), []);
});

test("a move is not proposed over the spend_cap Meta holds under capPerCampaign, which ads budget would refuse", async (t) => {
	// 190 PLN spent, then 14 and 16 PLN a day for 11 days: 520 PLN, under capPerCampaign 600.
	const { report, graph, record } = await load(t, pair(90, { daily: 10 }, { daily: 20 }));
	const { ids } = JSON.parse(readFileSync(record("spring"), "utf8")) as { ids: { campaign: string } };
	// Meta's spend_cap as it was set at creation, lower than the piece's cap raised since.
	const holds = async (cap: string) => {
		const form = new FormData();
		form.set("spend_cap", cap);
		await fetch(`${graph.url}/${ids.campaign}`, { method: "POST", headers: { Authorization: `Bearer ${ADS_TOKEN}` }, body: form });
		return budgets(await report("spring"));
	};
	assert.deepEqual(await holds("51999"), []);
	assert.equal((await holds("52000")).length, 2);
	assert.equal((await holds("0")).length, 2, "no spend_cap on Meta: capPerCampaign alone");
});

test("a move between a daily and a total budget keeps the total", async (t) => {
	const lower = await load(t, pair(90, { daily: 10 }, { total: 300 }));
	assert.deepEqual(budgets(await lower.report("spring")), ["  arthur meta ads budget spring krakow 258 --project shop", "  arthur meta ads budget spring warsaw 13.81 --project shop"]);
	const higher = await load(t, pair(90, { total: 200 }, { daily: 20 }));
	assert.deepEqual(budgets(await higher.report("spring")), ["  arthur meta ads budget spring krakow 16 --project shop", "  arthur meta ads budget spring warsaw 244 --project shop"]);
});

test("without an outcomes command the report judges by Meta's results only, moving budget between ad sets of one goal alone", async (t) => {
	const sets = (goal: string): Sets => ({ ...pair(), krakow: { ...(pair().krakow as Sets[string]), optimize: goal } });
	const one = await load(t, sets("LANDING_PAGE_VIEWS"), { byMeta: true });
	const lines = await one.report("spring");
	assert.equal(lines[1], "by Meta's results only");
	assert.equal(verdicts(lines).a1, "middling: cost per result 10 PLN, 1.00 times the ad set's median 10 PLN");
	assert.match(lines.join("\n"), /days of delivery 3, results 5$/m);
	assert.match(lines.join("\n"), /- move budget from ad set krakow to warsaw: cost per result 10 PLN in warsaw against 15 PLN in krakow;/);
	// A link click ad set's results are its clicks, never compared with another goal's.
	const clicked: Sets = { ...pair(), krakow: { optimize: "LINK_CLICKS", budget: { total: 300 }, ads: { b1: { spend: 45, clicks: 3, results: 99 }, b2: { spend: 45, clicks: 3, results: 99 } } } };
	const mixed = await load(t, clicked, { byMeta: true });
	const split = await mixed.report("spring");
	assert.equal(verdicts(split).b1, "middling: cost per result 15 PLN, 1.00 times the ad set's median 15 PLN");
	assert.deepEqual(budgets(split), []);
	// With sign-ups, the ad sets' goals do not matter: cost per sign-up is one measure.
	const signed = await load(t, sets("LINK_CLICKS"));
	assert.equal(budgets(await signed.report("spring")).length, 2);
});

test("by Meta's results, a dearest ad set of a goal of its own is passed over for the next pair", async (t) => {
	const three: Sets = { ...pair(90, { total: 200 }, { total: 200 }), gdansk: { budget: { total: 200 }, optimize: "LINK_CLICKS", ads: { c1: { spend: 100, clicks: 5 }, c2: { spend: 100, clicks: 5 } } } };
	const { report } = await load(t, three, { byMeta: true });
	assert.deepEqual(budgets(await report("spring")).map((line) => line.split(" ").slice(6, 8).join(" ")), ["spring krakow", "spring warsaw"]);
});

test("a reach ad set's results are the people reached; a goal Arthur never sets gets no verdict", async (t) => {
	const sets = { warsaw: { optimize: "REACH", ads: { a1: { spend: 10, reach: 2000 }, a2: { spend: 30, reach: 1000 }, a3: { spend: 15, reach: 1000 } } } };
	const { report, graph } = await load(t, sets, { byMeta: true, objective: "OUTCOME_AWARENESS" });
	const lines = await report("spring");
	assert.deepEqual(Object.values(verdicts(lines)).map((said) => said?.split(":")[0]), ["good", "weak", "middling"]);
	// One person reached costs under a grosz: the cost is said per 1000 reached, as `ads stats` says it.
	assert.match(lines.join("\n"), /^- ad a1 \(ACTIVE\): good: cost per 1000 reached 5 PLN, 0\.33 times the ad set's median 15 PLN; .*, results 2000$/m);
	assert.equal(proposed(lines)[0], "- pause ad a2 of ad set warsaw: cost per 1000 reached 30 PLN, 2.00 times the ad set's median 15 PLN");
	const id = graph.seen.find(({ path }) => path.endsWith("/adsets"))?.path.split("/").at(-2);
	const held = (await (await fetch(`${graph.url}/${id}/adsets`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	graph.scripted.set("campaign-adsets-stats", { status: 200, body: { data: held.data.map((set) => ({ ...set, optimization_goal: "IMPRESSIONS" })) } });
	const unknown = await report("spring");
	assert.deepEqual(Object.values(verdicts(unknown)), Array(3).fill("no verdict: results unknown for the goal IMPRESSIONS"));
	// With sign-ups the goal does not matter: cost per sign-up is judged all the same.
	const signed = await load(t, THREE);
	await signed.report("spring");
	const campaign = signed.graph.seen.find(({ path }) => path.endsWith("/adsets"))?.path.split("/").at(-2);
	const kept = (await (await fetch(`${signed.graph.url}/${campaign}/adsets`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	signed.graph.scripted.set("campaign-adsets-stats", { status: 200, body: { data: kept.data.map((set) => ({ ...set, optimization_goal: "IMPRESSIONS" })) } });
	assert.deepEqual(Object.values(verdicts(await signed.report("spring"))).map((said) => said?.split(":")[0]), ["good", "weak", "middling"]);
});

test("a reach ad set's costs are per 1000 reached in an ad that reached no one and in a budget move; by sign-ups they are per sign-up", async (t) => {
	const none = { warsaw: { optimize: "REACH", ads: { a1: { spend: 20, reach: 0 }, a2: { spend: 10, reach: 1000 }, a3: { spend: 10, reach: 1000 } } } };
	const silent = await load(t, none, { byMeta: true, objective: "OUTCOME_AWARENESS" });
	assert.equal(verdicts(await silent.report("spring")).a1, "weak: no result after 20 PLN, while the ad set pays 20 PLN per 1000 reached");
	const reached = (spend: number, reach: number, signups = 5) => ({ spend, reach, signups });
	const sets = {
		warsaw: { optimize: "REACH", ads: { a1: reached(50, 5000), a2: reached(50, 5000) } },
		krakow: { optimize: "REACH", budget: { total: 300 }, ads: { b1: reached(45, 3000, 3), b2: reached(45, 3000, 3) } },
	};
	const byMeta = await load(t, sets, { byMeta: true, objective: "OUTCOME_AWARENESS" });
	assert.match((await byMeta.report("spring")).join("\n"), /^- move budget from ad set krakow to warsaw: cost per 1000 reached 10 PLN in warsaw against 15 PLN in krakow;/m);
	const signed = await load(t, sets, { objective: "OUTCOME_AWARENESS" });
	const lines = await signed.report("spring");
	assert.equal(verdicts(lines).a1, "middling: cost per sign-up 10 PLN, 1.00 times the ad set's median 10 PLN");
	assert.match(lines.join("\n"), /^- move budget from ad set krakow to warsaw: cost per sign-up 10 PLN in warsaw against 15 PLN in krakow;/m);
});

test("when the outcomes command fails no ad is good or weak and nothing is paused or moved; its output is not repeated", async (t) => {
	const script = 'console.log("postgres://acme:hunter2@db/shop"); console.error("postgres://acme:hunter2@db/shop refused"); process.exit(1)';
	const { report, set } = await load(t, pair(), { script });
	const lines = await report("spring");
	assert.equal(lines[1], "sign-ups unavailable: no ad is called good or weak today; arthur meta ads stats spring --project shop says why");
	assert.deepEqual(Object.values(verdicts(lines)), Array(4).fill("no verdict: sign-ups unavailable"));
	assert.deepEqual(proposed(lines), ["proposals: none"]);
	assert.doesNotMatch(lines.join("\n"), /hunter2|sign-ups \d/);
	set({ warsaw: { ads: { a1: { spend: 600 }, a2: {} } }, krakow: { ads: { b1: {}, b2: {} } } });
	assert.match((await report("spring")).join("\n"), /^- end the campaign: it spent 600 PLN/m, "the money does not wait for the count");
});

test("an ad set with an ad whose sign-ups include another ad's gets no verdict, pause or move; the other ad sets are judged", async (t) => {
	const { report, record, graph } = await load(t, pair());
	const bare = { brief: "old.json", hash: "0", state: "paused", ids: { adSets: {}, images: {}, creatives: {}, ads: { a2: "1" } } };
	mkdirSync(join(record("autumn"), ".."), { recursive: true });
	writeFileSync(record("autumn"), JSON.stringify(bare));
	const lines = await report("spring");
	const why = "no verdict: the sign-ups of ad a2 include those of ad a2 of campaign shop/autumn";
	const middling = "middling: cost per sign-up 15 PLN, 1.00 times the ad set's median 15 PLN";
	assert.deepEqual(verdicts(lines), { a1: why, a2: why, b1: middling, b2: middling });
	assert.deepEqual(budgets(lines), []);
	assert.doesNotMatch(proposed(lines).join("\n"), /pause|warsaw/);
	// Made in Ads Manager under a2's name, so a2's sign-ups would count twice.
	writeFileSync(record("autumn"), JSON.stringify({ ...bare, ids: { ...bare.ids, ads: {} } }));
	const id = graph.seen.find(({ path }) => path.endsWith("/ads"))?.path.split("/").at(-2);
	const held = (await (await fetch(`${graph.url}/${id}/ads`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	const twice = held.data.map((ad) => ({ ...ad, effective_status: "ACTIVE" }));
	graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: [...twice, { ...twice[1], id: "999" }] } });
	assert.equal(verdicts(await report("spring")).a1, "no verdict: the sign-ups of ad a2 include those of each ad a2 of this campaign");
});

test("a campaign never started, ended or past its dates shows its verdicts and no pause, ad or move", async (t) => {
	const never = await load(t, THREE, { start: false });
	assert.deepEqual((await never.report()), ["project shop has no started campaign; arthur meta ads status lists the ones Arthur keeps"]);
	assert.deepEqual(never.graph.seen, [], "nothing is asked of Meta");
	const named = await never.report("spring");
	assert.equal(named[1], "no proposals: the campaign was never started");
	assert.equal(named.filter((line) => line.startsWith("- ad ")).length, 3);
	assert.doesNotMatch(named.join("\n"), /arthur meta ads pause/);
	writeFileSync(never.record("spring"), readFileSync(never.record("spring"), "utf8").replace('"state": "paused"', '"state": "ended"'));
	assert.equal((await never.report("spring"))[1], "no proposals: the campaign is ended");
	// The ad sets end at 00:00 UTC on 3 January.
	const over = await load(t, THREE, { now: "2027-01-03T00:00:00Z" });
	const late = await over.report("spring");
	assert.equal(late[1], "its run has ended: nothing of it delivers");
	assert.deepEqual(proposed(late), ["proposals: none"]);
	over.set({ warsaw: { ads: { a1: { spend: 600, signups: 1 }, a2: {}, a3: {} } } });
	assert.match((await over.report("spring")).join("\n"), /ads end spring/);
});

test("with the read of spend_cap refused the report of a started, paused or ended campaign keeps its numbers, goes by capPerCampaign and says why", async (t) => {
	const { report, graph, record } = await load(t, THREE);
	const { ids } = JSON.parse(readFileSync(record("spring"), "utf8")) as { ids: { campaign: string } };
	const holds = async (cap: string) => {
		const form = new FormData();
		form.set("spend_cap", cap);
		await fetch(`${graph.url}/${ids.campaign}`, { method: "POST", headers: { Authorization: `Bearer ${ADS_TOKEN}` }, body: form });
	};
	const said = "Meta's spend_cap could not be read, so this goes by capPerCampaign alone: instance (unnamed): error 2 for campaign shop/spring: Service temporarily unavailable: A title: A message";
	for (const state of ["started", "paused", "ended"]) {
		writeFileSync(record("spring"), readFileSync(record("spring"), "utf8").replace(/"state": "\w+"/, `"state": "${state}"`));
		await holds("60000");
		const byCap = await report("spring");
		assert.equal(byCap[0], `${HEAD}, spent 292 PLN of its cap of 600 PLN (capPerCampaign)`, state);
		assert.equal(Object.keys(verdicts(byCap)).length, 3, state);
		// Refused, Meta's 200 is unknown: the same numbers, verdicts and proposals as by the cap, and the refusal after the campaign line.
		await holds("20000");
		graph.scripted.set("campaign-read", graphError(500, 2, "Service temporarily unavailable"));
		assert.deepEqual(await report("spring"), byCap.toSpliced(1, 0, said), state);
		graph.scripted.delete("campaign-read");
	}
});

test("without a name every started campaign is reported, a broken record or a campaign Meta refuses one line, the others not hidden", async (t) => {
	const { report, record, graph, call } = await load(t, THREE);
	const beside = (name: string, content: string) => {
		mkdirSync(join(record(name), ".."), { recursive: true });
		writeFileSync(record(name), content);
	};
	beside("autumn", readFileSync(record("spring"), "utf8"));
	beside("broken", "{");
	beside("half", readFileSync(record("spring"), "utf8").replace('"state": "started"', '"state": "creating"'));
	// A folder with no record is no campaign.
	mkdirSync(join(record("empty"), ".."), { recursive: true });
	const lines = await report();
	assert.match(lines[0] ?? "", /^campaign shop\/broken has a broken record/);
	assert.deepEqual(lines.filter((line) => line.includes("through 2026-12-23")).map((line) => line.split(":")[0]), ["campaign shop/autumn", "campaign shop/spring"]);
	await assert.rejects(call("meta", ["ads", "report", "half"]), /^Error: campaign shop\/half is not finished creating/);
	await assert.rejects(call("meta", ["ads", "report", "summer"]), /^Error: project shop has no campaign summer/);
	graph.scripted.set("campaign-ads-stats", graphError(400, 80004, "There have been too many calls"));
	const refused = await report();
	assert.deepEqual(refused.slice(1).map((line) => line.split(": ").slice(0, 2).join(": ")), ["campaign shop/autumn: instance (unnamed)", "campaign shop/spring: instance (unnamed)"]);
	await assert.rejects(call("meta", ["ads", "report", "spring"]), /rate limited \(error 80004\)/);
	graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: [] } });
	assert.equal((await report("spring"))[0], "campaign shop/spring: no ads on Meta");
});

test("an ad Arthur's record lacks is judged under Meta's name, any token in it masked, and gets no command", async (t) => {
	const { report, graph, record } = await load(t, THREE);
	await report("spring");
	const id = graph.seen.find(({ path }) => path.endsWith("/ads"))?.path.split("/").at(-2);
	const held = (await (await fetch(`${graph.url}/${id}/ads`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	const kept = JSON.parse(readFileSync(record("spring"), "utf8")) as { ids: { ads: Record<string, string> } };
	delete kept.ids.ads.a2;
	writeFileSync(record("spring"), JSON.stringify(kept));
	graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: held.data.map((ad) => ({ ...ad, effective_status: "ACTIVE", ...(ad.name === "a2" ? { name: `old ${ADS_TOKEN}` } : {}) })) } });
	const lines = await report("spring");
	assert.match(lines.join("\n"), /^- ad old \[token\] \(ACTIVE\): weak: /m);
	assert.doesNotMatch(lines.join("\n"), /ads pause/);
	// Made in Ads Manager under a recorded ad's name: the command would act on the other ad.
	kept.ids.ads.a2 = "120210000000999";
	writeFileSync(record("spring"), JSON.stringify(kept));
	graph.scripted.delete("campaign-ads-stats");
	const twin = await report("spring");
	assert.match(twin.join("\n"), /^- ad a2 \(ACTIVE\): weak: /m);
	assert.doesNotMatch(twin.join("\n"), /ads pause/);
});

test("a token in an ad's name is masked in the /ads reply and the daily message", async (t) => {
	const { fake, report, graph, record, entries, sent } = await load(t, THREE, { reportAt: "09:00" });
	await report("spring");
	const id = graph.seen.find(({ path }) => path.endsWith("/ads"))?.path.split("/").at(-2);
	const held = (await (await fetch(`${graph.url}/${id}/ads`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	const kept = JSON.parse(readFileSync(record("spring"), "utf8")) as { ids: { ads: Record<string, string> } };
	delete kept.ids.ads.a2;
	writeFileSync(record("spring"), JSON.stringify(kept));
	// The zero-width space is no control character `text` drops, and no printed line's mask runs on these two: the report's own has to see past it.
	graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: held.data.map((ad) => ({ ...ad, effective_status: "ACTIVE", ...(ad.name === "a2" ? { name: `old ${ADS_TOKEN.slice(0, 8)}\u200b${ADS_TOKEN.slice(8)}` } : {}) })) } });
	await entries[0]?.run();
	for (const message of [await fake.host.commands.route("/ads"), sent()[0]?.text ?? ""]) {
		assert.match(message, /^- ad old \[token\] \(ACTIVE\): /m);
		assert.ok(!message.includes(ADS_TOKEN));
	}
});

test("a campaign with one ad set past its end still runs: that set gets nothing new, the other does, and the daily report goes", async (t) => {
	const { report, graph, record, entries, sent } = await load(t, { warsaw: { ads: { a1: {} } }, krakow: { ads: { b1: {} } } }, { reportAt: "09:00" });
	const { ids } = JSON.parse(readFileSync(record("spring"), "utf8")) as { ids: { adSets: Record<string, string> } };
	const form = new FormData();
	form.set("end_time", "2026-12-22T00:00:00Z");
	await fetch(`${graph.url}/${ids.adSets.krakow}`, { method: "POST", body: form, headers: { Authorization: `Bearer ${ADS_TOKEN}` } });
	const lines = await report("spring");
	assert.doesNotMatch(lines.join("\n"), /its run has ended/);
	assert.deepEqual(proposed(lines).filter((line) => line.startsWith("  ")).map((line) => line.split(" ").slice(5, 8).join(" ")), ["add spring warsaw"]);
	await entries[0]?.run();
	assert.equal(sent().length, 1);
});

test("/ads replies the report of its chat's project, the main one or the one named; with no campaign it says so", async (t) => {
	const { fake, report, record } = await load(t, THREE);
	const whole = (await report()).join("\n");
	const route = (text: string, place?: string) => fake.host.commands.route(text, place === undefined ? {} : { channel: "telegram", place });
	assert.equal(await route("/ads"), whole);
	assert.equal(await route("/ads shop"), whole);
	assert.equal(await route("/ads", "shop"), whole);
	assert.match(await route("/ads", "bare"), /^\/ads failed: project bare has no ads in its marketingMeta/);
	assert.equal(await route("/ads shop", "bare"), whole, "the project named wins over the chat's");
	assert.equal(await route("/ads shop now"), "usage: /ads [project]");
	assert.match(await route("/ads nope"), /^\/ads failed: project nope has no marketingMeta\.project/);
	writeFileSync(record("spring"), readFileSync(record("spring"), "utf8").replace('"state": "started"', '"state": "ended"'));
	assert.equal(await route("/ads"), "project shop has no started campaign; arthur meta ads status lists the ones Arthur keeps");
});

test("arthur ads is meta ads report from a shell, under its rule of who may run it, and refused in a job", async (t) => {
	const { call, report, command, fake } = await load(t, THREE);
	const whole = await report();
	assert.deepEqual((await call("ads", [])).lines, whole);
	assert.deepEqual((await call("ads", ["shop"], "bare")).lines, whole);
	for (const wrong of [["a", "b"], ["--all"]]) {
		const { code, err } = await call("ads", wrong);
		assert.deepEqual([code, err], [2, "usage: arthur ads [<project>]"]);
	}
	assert.equal(command("ads")?.inJob, undefined);
	fake.provide("actor", () => ({ actor: "agent:bare" }));
	await assert.rejects(call("ads", []), /the agent of project bare may not act on shop/);
	const usage = await call("meta", ["ads", "report", "a", "b"]);
	assert.equal(usage.code, 2);
});

test("a report longer than a message is cut at a line, the proposals kept, with the command to read it whole", async (t) => {
	const ads = Object.fromEntries(Array.from({ length: 40 }, (_, n) => [`a${n}`, n === 0 ? { spend: 100 } : { spend: 10, signups: 5 }]));
	const { fake, report, entries, sent } = await load(t, { warsaw: { ads } }, { reportAt: "09:00" });
	const whole = await report();
	const reply = await fake.host.commands.route("/ads");
	const note = "\n… cut; arthur meta ads report --project shop prints it whole";
	assert.ok(whole.join("\n").length > 4096 && reply.length <= 4096 && reply.endsWith(note), String(reply.length));
	const kept = reply.slice(0, -note.length).split("\n");
	assert.deepEqual(kept, whole.slice(0, kept.length), "whole lines of the report");
	assert.ok([...kept, whole[kept.length]].join("\n").length + note.length > 4096, "as many as fit");
	assert.match(reply, /arthur meta ads pause spring a0 --project shop/);
	await entries[0]?.run();
	const [message] = sent();
	assert.ok((message?.text.length ?? 0) <= 4096 && message?.text.endsWith(note), String(message?.text.length));
});

test("cutReport leaves a report of exactly the limit whole and cuts one character more at the last line that fits", () => {
	const note = "\n… cut; arthur meta ads report --project shop prints it whole";
	const lines = ["x".repeat(100), "y".repeat(100)];
	assert.equal(cutReport(lines, 201, "shop"), lines.join("\n"));
	assert.equal(cutReport(lines, 200, "shop"), `${lines[0]}${note}`);
	assert.equal(cutReport(lines, 100 + note.length, "shop"), `${lines[0]}${note}`, "a line that just fits is kept");
	assert.equal(cutReport(lines, 99 + note.length, "shop"), note);
	assert.equal(cutReport(lines, 1, "shop"), note, "a limit under the note itself still ends");
});

test("a /ads reply and a daily message of exactly 4096 characters go whole, one more is cut", async (t) => {
	const { fake, report, graph, record, entries, sent } = await load(t, THREE, { reportAt: "09:00" });
	await report("spring");
	const id = graph.seen.find(({ path }) => path.endsWith("/ads"))?.path.split("/").at(-2);
	const held = (await (await fetch(`${graph.url}/${id}/ads`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as { data: Record<string, unknown>[] };
	const kept = JSON.parse(readFileSync(record("spring"), "utf8")) as { ids: { ads: Record<string, string> } };
	delete kept.ids.ads.a2;
	writeFileSync(record("spring"), JSON.stringify(kept));
	// An ad the record lacks is printed under Meta's name, so its length sets the report's.
	const named = (length: number) => graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: held.data.map((ad) => ({ ...ad, effective_status: "ACTIVE", ...(ad.name === "a2" ? { name: "x".repeat(length) } : {}) })) } });
	const daily = async () => {
		await entries[0]?.run();
		return sent().at(-1)?.text ?? "";
	};
	for (const message of [() => fake.host.commands.route("/ads"), daily]) {
		named(1);
		const room = 4096 - (await message()).length + 1;
		named(room);
		const whole = await message();
		assert.deepEqual([whole.length, whole.includes("… cut")], [4096, false]);
		named(room + 1);
		const cut = await message();
		assert.ok(cut.length <= 4096 && cut.includes("… cut"), String(cut.length));
	}
});

test("ads.reportAt registers one daily entry with run, which sends each project with a running campaign its report once", async (t) => {
	const { entries, sent, report, graph } = await load(t, THREE, { reportAt: "09:00" });
	assert.deepEqual(entries.map(({ id, at, option, run }) => [id, at, option, typeof run]), [["ads-report", "09:00", "ads.reportAt", "function"]]);
	const whole = (await report()).join("\n");
	graph.seen.length = 0;
	await entries[0]?.run();
	const head = "marketing-meta: the daily ads report of project shop. Send it to the owner, and ask him each pause, budget and end it proposes as an outside decision: the command without --decision prints the line to ask with, and after his yes run it with --decision <id>. A new ad (ads add) is created paused without a decision and starts through ads resume, on his yes.";
	assert.deepEqual(sent(), [{ text: `${head}\n\n${whole}`, project: "shop" }], "nothing for a project without ads, or without an ads token");
	assert.deepEqual(graph.seen.filter(({ method }) => method !== "GET"), []);
});

test("the daily report sends nothing for a campaign not started or past its dates, and one line when Meta refuses it", async (t) => {
	const never = await load(t, THREE, { reportAt: "09:00", start: false });
	await never.entries[0]?.run();
	assert.deepEqual([never.sent(), never.graph.seen], [[], []]);
	const over = await load(t, THREE, { reportAt: "09:00", now: "2027-01-03T00:00:00Z" });
	await over.entries[0]?.run();
	assert.deepEqual(over.sent(), []);
	over.graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: [] } });
	await over.entries[0]?.run();
	assert.deepEqual(over.sent(), [], "a campaign with no ads on Meta says nothing either");
	const refused = await load(t, THREE, { reportAt: "09:00" });
	refused.graph.scripted.set("ad-account", graphError(400, 190, `Bad token ${ADS_TOKEN}`));
	await refused.entries[0]?.run();
	const [message] = refused.sent();
	assert.match(message?.text ?? "", /\n\nthe ads report failed: instance \(unnamed\): the ads token/);
	for (const secret of [TOKEN, PAGE_TOKEN, ADS_TOKEN]) assert.ok(!message?.text.includes(secret));
});

test("without ads.reportAt nothing is registered; with it and no schedule plugin the load is refused", async (t) => {
	const { entries } = await load(t, THREE);
	assert.deepEqual(entries, []);
	await assert.rejects(load(t, THREE, { reportAt: "09:00", schedule: false }), /^Error: ads\.reportAt needs the schedule plugin, which runs the daily ads report/);
});

test("a config that lists the schedule plugin after marketing-meta loads: its setup runs after schedule's, so ads.reportAt finds it", () => {
	const folder = temporaryFolder();
	execFileSync("git", ["init", "--quiet", folder]);
	const plugin = JSON.stringify(fileURLToPath(new URL("../src/marketing-meta.ts", import.meta.url)));
	const stub = (name: string, provides: string, answer: string) => `{ name: "${name}", setup(host) { host.provide("${provides}", () => ${answer}); } }`;
	const plugins = [`{ name: "orchestration", setup() {} }`, stub("projects", "projects", "[]"), `marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], ads: { reportAt: "09:00" } })`, stub("schedule", "schedule.register", "undefined")];
	writeFileSync(join(folder, "arthur.config.ts"), `import { marketingMeta } from ${plugin};\nexport default { plugins: [${plugins.join(", ")}] };\n`);
	const env = { PATH: process.env.PATH ?? "", HOME: folder, XDG_CONFIG_HOME: join(folder, ".config"), NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE, ARTHUR_JOB: "", ARTHUR_MARKETING_META_TOKEN: TOKEN };
	const run = spawnSync(process.execPath, [fileURLToPath(import.meta.resolve("@arthur/core/cli")), "ads", "--help"], { cwd: folder, encoding: "utf8", env });
	assert.equal(run.status, 0, run.stderr);
	assert.match(run.stdout, /^# arthur ads\n/);
});

test("an ad set Arthur's record lacks gets no new ad and takes no part in a budget move", async (t) => {
	const alone = await load(t, { warsaw: { ads: { a1: {} } }, krakow: { ads: { b1: {} } } });
	const moving = await load(t, pair());
	const without = (loaded: typeof alone, set: string) => {
		const before = readFileSync(loaded.record("spring"), "utf8");
		const kept = JSON.parse(before) as { ids: { adSets: Record<string, string> } };
		delete kept.ids.adSets[set];
		writeFileSync(loaded.record("spring"), JSON.stringify(kept));
		return () => writeFileSync(loaded.record("spring"), before);
	};
	const added = async () => (await alone.report("spring")).filter((line) => line.startsWith("  arthur meta ads add ")).map((line) => line.split(" ")[7]);
	assert.deepEqual(await added(), ["warsaw", "krakow"]);
	without(alone, "krakow");
	assert.deepEqual(await added(), ["warsaw"]);
	assert.equal(budgets(await moving.report("spring")).length, 2);
	// Either side of the move: the dearer ad set, then the cheaper.
	for (const set of ["krakow", "warsaw"]) {
		const restore = without(moving, set);
		assert.deepEqual(budgets(await moving.report("spring")), [], set);
		restore();
	}
});

test("every campaign's proposals come before any verdict, so a cut message keeps those of the second campaign too", async (t) => {
	// By Meta's results: the second record is a copy, whose sign-ups would be both campaigns'.
	const ads = Object.fromEntries(Array.from({ length: 40 }, (_, n) => [`a${n}`, n === 0 ? { spend: 100 } : { spend: 10, results: 5 }]));
	const { fake, report, entries, sent, record } = await load(t, { warsaw: { ads } }, { reportAt: "09:00", byMeta: true });
	mkdirSync(join(record("autumn"), ".."), { recursive: true });
	writeFileSync(record("autumn"), readFileSync(record("spring"), "utf8"));
	const whole = await report();
	const firstVerdict = whole.findIndex((line) => line.startsWith("ad set "));
	assert.ok(whole.slice(firstVerdict).every((line) => line.startsWith("ad set ") || line.startsWith("- ad ")), "nothing but verdicts after the first one");
	assert.deepEqual(whole.filter((line) => line.startsWith("ad set ")), ["ad set warsaw of campaign shop/autumn:", "ad set warsaw of campaign shop/spring:"]);
	await entries[0]?.run();
	for (const message of [await fake.host.commands.route("/ads"), sent()[0]?.text ?? ""]) {
		assert.ok(message.length <= 4096);
		for (const campaign of ["autumn", "spring"]) assert.match(message, new RegExp(`arthur meta ads pause ${campaign} a0 --project shop`));
	}
});

test("a cut that takes proposed commands says how many", () => {
	const command = (ad: string) => `  arthur meta ads pause spring ${ad} --project shop`;
	const note = (commands: string) => `\n… cut, ${commands} with it; arthur meta ads report --project shop prints it whole`;
	const lines = ["x".repeat(200), command("a1"), command("a2"), "y".repeat(200)];
	assert.equal(cutReport(lines, 200 + note("2 proposed commands").length, "shop"), `${lines[0]}${note("2 proposed commands")}`);
	assert.equal(cutReport(lines, 201 + command("a1").length + note("1 proposed command").length, "shop"), `${lines[0]}\n${lines[1]}${note("1 proposed command")}`);
});

test("an ad with sign-ups and nothing spent is too early, never compared as free, and moves no budget", async (t) => {
	const free = { signups: 5 };
	const { report } = await load(t, { warsaw: { ads: { a1: free, a2: free } }, krakow: { ads: { b1: free, b2: free } } });
	const lines = await report("spring");
	assert.deepEqual(Object.values(verdicts(lines)), Array(4).fill("too early: needs 0.01 PLN more spend"));
	assert.deepEqual(proposed(lines), ["proposals: none"]);
	assert.doesNotMatch(lines.join("\n"), /NaN|Infinity/);
});
