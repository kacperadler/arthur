import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { spendWatch } from "../src/ads-watch.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ACCOUNT, ADS_TOKEN, fakeGraph, graphError, PAGE, TOKEN } from "./fake-graph.ts";

// The money watch on the fake host, against the fake Marketing API (spec/roadmap.md, entry 128): in `arthur run` each
// started campaign's spend once an hour, one notice at 80% of the cap, one at 100% or more with a message to the
// project's agent, one per disapproved ad, nothing changed on Meta. No test reaches the real Meta API.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN, ARTHUR_MARKETING_META_ADS_TOKEN: ADS_TOKEN };
const PATH = "marketing/ads/spring.json";
const AD_SET = { places: { countries: ["PL"] }, age: [18, 65], placements: "auto", budget: { daily: 10 }, optimize: "LINK_CLICKS" };
const AD = { text: "Spring sale", picture: "marketing/ads/a1.jpg", link: "https://acme.example/" };
const BRIEF = { name: "spring", objective: "OUTCOME_TRAFFIC", special: [], start: "2026-12-20", end: "2027-01-03", adSets: [{ ...AD_SET, name: "warsaw" }, { ...AD_SET, name: "krakow" }], ads: [{ ...AD, name: "a1", adSet: "warsaw" }, { ...AD, name: "a2", adSet: "krakow" }] };

// The plugin on the fake host with `spring` created and started (or left paused); `spend`, `effective` and `feedback` are
// Meta's, changed as a test goes. `watch` is one pass of the money watch, as `arthur run` makes each hour.
async function load(t: TestContext, { start = true } = {}) {
	const spend: Record<string, string> = {};
	const effective: Record<string, string> = {};
	const feedback: Record<string, unknown> = {};
	const graph = await fakeGraph(t, { spend, effective, feedback });
	const checkout = temporaryFolder();
	mkdirSync(join(checkout, "marketing", "ads"), { recursive: true });
	writeFileSync(join(checkout, "marketing", "ads", "a1.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN" }], apiUrl: graph.url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	const piece = { page: PAGE.id, ads: { account: ACCOUNT.id, capPerCampaign: 600, payor: "Acme sp. z o.o.", beneficiary: "Acme" } };
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", path: checkout, pieces: marketingMeta.project(piece) }]);
	fake.provide("decision.owner", () => "");
	await fake.setup(plugin);
	const meta = fake.commands.find((each) => each.name === "meta");
	const run = async (...args: string[]) => {
		const log = t.mock.method(console, "log", () => {});
		try {
			assert.equal(await meta?.run({ args, project: "shop" }), 0, args.join(" "));
		} finally {
			log.mock.restore();
		}
	};
	// Each campaign after spring names its ads after itself: one name is one campaign's (ads-names.ts).
	const make = async (name: string, started = start) => {
		writeFileSync(join(checkout, PATH), JSON.stringify({ ...BRIEF, name, ads: BRIEF.ads.map((ad) => ({ ...ad, name: name === "spring" ? ad.name : `${name}-${ad.name}` })) }));
		await run("ads", "create", PATH);
		if (started) await run("ads", "start", name, "--decision", "SH-D0");
	};
	await make("spring");
	graph.seen.length = 0;
	const instance = { name: undefined, label: "(unnamed)", tokenEnv: "ARTHUR_MARKETING_META_TOKEN", base: graph.url, token: TOKEN, ads: { tokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN", token: ADS_TOKEN }, hide: [TOKEN, ADS_TOKEN] };
	const watch = spendWatch(fake.host, [{ name: "shop", instance, piece }]);
	const told = () => fake.emitted.filter((event) => event.name === "coordinator-message" || event.name === "notice").map((event) => [event.name, event.data]);
	const folder = (name: string) => join(fake.host.folder, "ads", "shop", name);
	const errors: string[] = [];
	t.mock.method(console, "error", (line: string) => void errors.push(line));
	return { graph, plugin, fake, run, make, watch, told, folder, errors, spend, effective, feedback };
}

const NEAR = (name: string, spent: string) => ["notice", { text: `marketing-meta: campaign shop/${name} has spent ${spent} PLN, 80% or more of its cap of 600 PLN (capPerCampaign)` }];
const REACHED = (name: string, spent: string) => {
	const said = `marketing-meta: campaign shop/${name} has spent ${spent} PLN, its cap of 600 PLN (capPerCampaign) or more`;
	return [
		["notice", { text: `${said}; Arthur changes nothing on Meta by itself` }],
		["coordinator-message", { text: `${said}. Propose to the owner to end it: arthur meta ads end ${name} --project shop prints the line to ask him with; after his yes run it with --decision <id>`, project: "shop" }],
	];
};

test("the spend is told once at 80% of the cap and once at 100% with a message to the project's agent; nothing is changed on Meta", async (t) => {
	const { watch, told, spend, graph } = await load(t);
	await watch();
	assert.deepEqual(told(), [], "a campaign with no spend yet");
	spend.warsaw = "470";
	spend.krakow = "9.99";
	await watch();
	assert.deepEqual(told(), [], "479.99 PLN is under 80%");
	spend.krakow = "10";
	await watch();
	await watch();
	assert.deepEqual(told(), [NEAR("spring", "480")]);
	spend.krakow = "130";
	await watch();
	await watch();
	spend.krakow = "150";
	await watch();
	assert.deepEqual(told(), [NEAR("spring", "480"), ...REACHED("spring", "600")]);
	assert.ok(graph.seen.every((each) => each.method === "GET"), "the watch only reads");
	const insights = graph.seen.find(({ path }) => path.endsWith("/insights"));
	assert.deepEqual([insights?.query.date_preset, insights?.query.fields], ["maximum", "spend,account_currency"]);
});

test("a spend that passes the cap between two reads is told once, as reached, never as 80% after it", async (t) => {
	const { watch, told, spend } = await load(t);
	spend.warsaw = "601";
	await watch();
	spend.warsaw = "500";
	await watch();
	assert.deepEqual(told(), REACHED("spring", "601"));
});

test("an ad Meta disapproved is told once with its feedback, under its record's name", async (t) => {
	const { watch, told, effective, feedback } = await load(t);
	effective.a2 = "DISAPPROVED";
	feedback.a2 = { global: { "Personal attributes": `Asserts an attribute ${ADS_TOKEN}` } };
	await watch();
	await watch();
	effective.a1 = "DISAPPROVED";
	await watch();
	assert.deepEqual(told(), [
		["notice", { text: "marketing-meta: Meta disapproved ad a2 of campaign shop/spring: Personal attributes: Asserts an attribute [token]" }],
		["notice", { text: "marketing-meta: Meta disapproved ad a1 of campaign shop/spring: Meta gave no reason" }],
	]);
});

test("what was told survives a restart; a broken watch.json tells it again rather than losing it", async (t) => {
	const { watch, told, spend, fake, graph, folder } = await load(t);
	spend.warsaw = "480";
	await watch();
	const instance = { name: undefined, label: "(unnamed)", tokenEnv: "ARTHUR_MARKETING_META_TOKEN", base: graph.url, token: TOKEN, ads: { tokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN", token: ADS_TOKEN }, hide: [] };
	const again = spendWatch(fake.host, [{ name: "shop", instance, piece: { page: PAGE.id, ads: { account: ACCOUNT.id, capPerCampaign: 600, payor: "p", beneficiary: "b" } } }]);
	await again();
	assert.deepEqual(told(), [NEAR("spring", "480")]);
	writeFileSync(join(folder("spring"), "watch.json"), "{broken");
	await again();
	assert.deepEqual(told(), [NEAR("spring", "480"), NEAR("spring", "480")]);
	assert.deepEqual(JSON.parse(readFileSync(join(folder("spring"), "watch.json"), "utf8")), { near: true, reached: false, disapproved: [] });
});

test("only a started campaign is read: one never started or ended costs no request", async (t) => {
	const { watch, told, spend, graph, run } = await load(t, { start: false });
	spend.warsaw = "700";
	await watch();
	assert.deepEqual([graph.seen, told()], [[], []]);
	await run("ads", "start", "spring", "--decision", "SH-D1");
	await run("ads", "end", "spring", "--decision", "SH-D2");
	graph.seen.length = 0;
	await watch();
	assert.deepEqual([graph.seen, told()], [[], []]);
});

test("while Meta does not answer nothing is told or kept, the line is logged, and the next hour reads again", async (t) => {
	const { watch, told, spend, graph, folder, errors } = await load(t);
	spend.warsaw = "480";
	graph.scripted.set("campaign-insights-spend", graphError(500, 2, "Service temporarily unavailable"));
	await watch();
	assert.deepEqual(told(), []);
	assert.equal(existsSync(join(folder("spring"), "watch.json")), false);
	assert.deepEqual(errors, ["marketing-meta: the money watch of shop/spring: instance (unnamed): error 2 for the spend of shop/spring: Service temporarily unavailable: A title: A message"]);
	graph.scripted.delete("campaign-insights-spend");
	await watch();
	assert.deepEqual(told(), [NEAR("spring", "480")]);
});

test("one campaign Meta refuses, or whose record is broken, does not stop the others", async (t) => {
	const { watch, told, spend, make, folder, errors } = await load(t);
	await make("autumn");
	await make("broken");
	const record = JSON.parse(readFileSync(join(folder("autumn"), "campaign.json"), "utf8")) as { ids: { campaign: string } };
	record.ids.campaign = "999";
	writeFileSync(join(folder("autumn"), "campaign.json"), JSON.stringify(record));
	writeFileSync(join(folder("broken"), "campaign.json"), "{broken");
	spend.warsaw = "480";
	await watch();
	assert.deepEqual(told(), [NEAR("spring", "480")]);
	assert.deepEqual(errors.map((line) => line.split(": ").slice(0, 2).join(": ")), ["marketing-meta: the money watch of shop/autumn", "marketing-meta: the money watch of shop/broken"]);
});

test("a pass still waiting for Meta is not doubled", async (t) => {
	const { watch, told, spend, graph } = await load(t);
	spend.warsaw = "480";
	await Promise.all([watch(), watch()]);
	assert.equal(graph.seen.filter(({ path }) => path.endsWith("/insights")).length, 1);
	assert.deepEqual(told(), [NEAR("spring", "480")]);
	await watch();
	assert.equal(graph.seen.filter(({ path }) => path.endsWith("/insights")).length, 2, "the next hour reads again");
});

test("start() reads the spend at once and each hour after, not before, and stop() ends it", async (t) => {
	const { plugin, told, spend, graph } = await load(t);
	const reads = () => graph.seen.filter(({ path }) => path.endsWith("/insights")).length;
	const ads = () => graph.seen.filter(({ path }) => path.endsWith("/ads")).length;
	t.mock.timers.enable({ apis: ["setInterval"] });
	spend.warsaw = "480";
	plugin.start?.();
	await until("the spend read at start", () => told().length === 1);
	t.mock.timers.tick(60 * 60 * 1000 - 1);
	assert.equal(reads(), 1, "not before the hour");
	spend.warsaw = "600";
	t.mock.timers.tick(1);
	await until("the next hour's read", () => told().length === 3);
	assert.deepEqual([reads(), ads()], [2, 2]);
	plugin.stop?.();
	t.mock.timers.tick(60 * 60 * 1000);
	// One round trip to the fake: a read the stopped timer still started would have reached it by then.
	await fetch(graph.url);
	assert.equal(reads(), 2, "no read after stop");
});
