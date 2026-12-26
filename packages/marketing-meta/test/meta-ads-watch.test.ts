import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { spendWatch } from "../src/ads-watch.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ACCOUNT, ADS_TOKEN, fakeGraph, graphError, PAGE, split, TOKEN } from "./fake-graph.ts";

// The money watch on the fake host, against the fake Marketing API (spec/roadmap.md, entry 128): in `arthur run` each
// started campaign's spend once an hour, one notice at 80% of the lower of capPerCampaign and Meta's spend_cap, one at
// 100% or more of it with a message to the project's agent, one per disapproved ad, nothing changed on Meta. No test reaches the real Meta API.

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
	const instance = { name: undefined, label: "(unnamed)", tokenEnv: "ARTHUR_MARKETING_META_TOKEN", base: graph.url, uploads: { origin: "http://127.0.0.1:9", version: "v27.0" }, token: TOKEN, ads: { tokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN", token: ADS_TOKEN }, hide: [TOKEN, ADS_TOKEN] };
	// A watch of the piece with this capPerCampaign, as `arthur run` makes after the owner changed it.
	const capped = (cap: number) => spendWatch(fake.host, [{ name: "shop", instance, piece: { ...piece, ads: { ...piece.ads, capPerCampaign: cap } } }]);
	const watch = capped(600);
	const told = () => fake.emitted.filter((event) => event.name === "coordinator-message" || event.name === "notice").map((event) => [event.name, event.data]);
	const folder = (name: string) => join(fake.host.folder, "ads", "shop", name);
	const errors: string[] = [];
	t.mock.method(console, "error", (line: string) => void errors.push(line));
	// Meta's spend_cap of spring changed on its side, in minor units, as the owner may in Ads Manager.
	const holds = async (cap: string) => {
		const { ids } = JSON.parse(readFileSync(join(folder("spring"), "campaign.json"), "utf8")) as { ids: { campaign: string } };
		const form = new FormData();
		form.set("spend_cap", cap);
		await fetch(`${graph.url}/${ids.campaign}`, { method: "POST", headers: { Authorization: `Bearer ${ADS_TOKEN}` }, body: form });
	};
	return { graph, plugin, fake, run, make, capped, watch, told, folder, errors, spend, effective, feedback, holds };
}

const CAP = (cap: string) => `its cap of ${cap} PLN (capPerCampaign)`;
// Meta's limit: the spend_cap the campaign got from capPerCampaign at its creation.
const META = (held: string) => `the ${held} PLN Meta stops it at (spend_cap, set when the campaign was created)`;
const NEAR = (name: string, spent: string, cap = "600", limit = CAP(cap)) => ["notice", { text: `marketing-meta: campaign shop/${name} has spent ${spent} PLN, 80% or more of ${limit}` }];
const REACHED = (name: string, spent: string, cap = "600", limit = CAP(cap)) => {
	const said = `marketing-meta: campaign shop/${name} has spent ${spent} PLN, ${limit} or more`;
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
	const { graph, watch, told, effective, feedback, folder } = await load(t);
	// The fake keys both by the ad's name on Meta, `renamed` below.
	effective.renamed = "DISAPPROVED";
	feedback.renamed = { global: { "Personal attributes": `Asserts an attribute ${ADS_TOKEN.slice(0, 8)}\u200b${ADS_TOKEN.slice(8)}` } };
	// Renamed in Ads Manager: the record's name is still the one told.
	const { ids } = JSON.parse(readFileSync(join(folder("spring"), "campaign.json"), "utf8")) as { ids: { ads: Record<string, string> } };
	const form = new FormData();
	form.set("name", "renamed");
	await fetch(`${graph.url}/${ids.ads.a2}`, { method: "POST", headers: { Authorization: `Bearer ${ADS_TOKEN}` }, body: form });
	await watch();
	effective.a1 = "DISAPPROVED";
	await watch();
	assert.deepEqual(told(), [
		["notice", { text: "marketing-meta: Meta disapproved ad a2 of campaign shop/spring: Personal attributes: Asserts an attribute [token]" }],
		["notice", { text: "marketing-meta: Meta disapproved ad a1 of campaign shop/spring: Meta gave no reason" }],
	]);
});

test("Meta's currency and an unrecorded ad's name echoing a token are told as [token] (AR0870)", async (t) => {
	const { watch, told, graph } = await load(t);
	graph.scripted.set("campaign-insights-spend", { status: 200, body: { data: [{ spend: "600", account_currency: split(ADS_TOKEN) }] } });
	graph.scripted.set("campaign-ads-watch", { status: 200, body: { data: [{ name: split(TOKEN), effective_status: "DISAPPROVED", id: "999" }] } });
	await watch();
	const [notice, message, disapproved] = told();
	assert.deepEqual(notice, ["notice", { text: "marketing-meta: campaign shop/spring has spent 600 [token], its cap of 600 [token] (capPerCampaign) or more; Arthur changes nothing on Meta by itself" }]);
	assert.doesNotMatch(JSON.stringify(message), /EAAG/);
	assert.deepEqual(disapproved, ["notice", { text: "marketing-meta: Meta disapproved ad [token] of campaign shop/spring: Meta gave no reason" }]);
});

test("what was told survives a restart; a broken watch.json tells it again rather than losing it", async (t) => {
	const { watch, told, spend, fake, graph, folder } = await load(t);
	spend.warsaw = "480";
	await watch();
	const instance = { name: undefined, label: "(unnamed)", tokenEnv: "ARTHUR_MARKETING_META_TOKEN", base: graph.url, uploads: { origin: "http://127.0.0.1:9", version: "v27.0" }, token: TOKEN, ads: { tokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN", token: ADS_TOKEN }, hide: [] };
	const again = spendWatch(fake.host, [{ name: "shop", instance, piece: { page: PAGE.id, ads: { account: ACCOUNT.id, capPerCampaign: 600, payor: "p", beneficiary: "b" } } }]);
	await again();
	assert.deepEqual(told(), [NEAR("spring", "480")]);
	writeFileSync(join(folder("spring"), "watch.json"), "{broken");
	await again();
	assert.deepEqual(told(), [NEAR("spring", "480"), NEAR("spring", "480")]);
	assert.deepEqual(JSON.parse(readFileSync(join(folder("spring"), "watch.json"), "utf8")), { near: true, reached: false, cap: 60000, meta: false, held: 60000, disapproved: [] });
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
	// autumn's two reads are each refused and each logged; the broken record is one line.
	assert.deepEqual(errors.map((line) => line.split(": ").slice(0, 2).join(": ")), ["marketing-meta: the money watch of shop/autumn", "marketing-meta: the money watch of shop/autumn", "marketing-meta: the money watch of shop/broken"]);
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
	const { plugin, told, spend, graph, folder } = await load(t);
	const reads = () => graph.seen.filter(({ path }) => path.endsWith("/insights")).length;
	const ads = () => graph.seen.filter(({ path }) => path.endsWith("/ads")).length;
	// A pass writes watch.json last: the clock moved before that is a tick the pass still running skips.
	const kept = join(folder("spring"), "watch.json");
	t.mock.timers.enable({ apis: ["setInterval"] });
	spend.warsaw = "480";
	plugin.start?.();
	await until("the pass at start to end", () => existsSync(kept));
	t.mock.timers.tick(60 * 60 * 1000 - 1);
	assert.equal(reads(), 1, "not before the hour");
	spend.warsaw = "600";
	t.mock.timers.tick(1);
	await until("the next hour's pass to end", () => readFileSync(kept, "utf8").includes('"reached":true'));
	assert.deepEqual([told().length, reads(), ads()], [3, 2, 2]);
	plugin.stop?.();
	t.mock.timers.tick(60 * 60 * 1000);
	// One round trip to the fake: a read the stopped timer still started would have reached it by then.
	await fetch(graph.url);
	assert.equal(reads(), 2, "no read after stop");
});

test("with the ads read refused the 80% and 100% notices go out once each, and the next read of the ads tells the disapproved", async (t) => {
	const { watch, told, spend, effective, graph, errors } = await load(t);
	effective.a2 = "DISAPPROVED";
	graph.scripted.set("campaign-ads-watch", graphError(500, 2, "Service temporarily unavailable"));
	spend.warsaw = "480";
	await watch();
	await watch();
	spend.warsaw = "600";
	await watch();
	await watch();
	assert.deepEqual(told(), [NEAR("spring", "480"), ...REACHED("spring", "600")]);
	const failed = "marketing-meta: the money watch of shop/spring: instance (unnamed): error 2 for the ads of shop/spring: Service temporarily unavailable: A title: A message";
	assert.deepEqual(errors, [failed, failed, failed, failed], "each failed read is logged");
	graph.scripted.delete("campaign-ads-watch");
	await watch();
	await watch();
	assert.deepEqual(told().slice(3), [["notice", { text: "marketing-meta: Meta disapproved ad a2 of campaign shop/spring: Meta gave no reason" }]]);
});

test("with the spend read refused a disapproved ad is still told, once, and what was told of the spend is kept", async (t) => {
	const { watch, told, spend, effective, graph } = await load(t);
	spend.warsaw = "480";
	await watch();
	effective.a2 = "DISAPPROVED";
	graph.scripted.set("campaign-insights-spend", graphError(500, 2, "Service temporarily unavailable"));
	await watch();
	await watch();
	graph.scripted.delete("campaign-insights-spend");
	await watch();
	assert.deepEqual(told(), [NEAR("spring", "480"), ["notice", { text: "marketing-meta: Meta disapproved ad a2 of campaign shop/spring: Meta gave no reason" }]]);
});

test("a campaign created at 600 PLN with capPerCampaign raised to 1000 is told at 80% and 100% of Meta's 600, once each, naming Meta's limit", async (t) => {
	const { capped, told, spend } = await load(t);
	const raised = capped(1000);
	for (const spent of ["479.99", "480", "480", "599.99", "600", "600"]) {
		spend.warsaw = spent;
		await raised();
	}
	assert.deepEqual(told(), [NEAR("spring", "480", "600", META("600")), ...REACHED("spring", "600", "600", META("600"))]);
});

test("a raised capPerCampaign tells that Meta still stops at 600; with Meta's spend_cap over it, each changed cap is told as its own", async (t) => {
	const { watch, capped, told, spend, holds } = await load(t);
	spend.warsaw = "600";
	await watch();
	const raised = capped(1000);
	await raised();
	await raised();
	assert.deepEqual(told(), [...REACHED("spring", "600"), ...REACHED("spring", "600", "600", META("600"))]);
	await holds("200000");
	await raised();
	assert.equal(told().length, 4, "600 is 60% of the new cap");
	for (const spent of ["800", "800", "1000", "1000"]) {
		spend.warsaw = spent;
		await raised();
	}
	assert.deepEqual(told().slice(4), [NEAR("spring", "800", "1000"), ...REACHED("spring", "1000", "1000")]);
	// Raised again with the spend already over 80% of it: told at once, though nothing else moved. Then lowered: the lower cap's own.
	await capped(1200)();
	await capped(1200)();
	await capped(900)();
	await capped(900)();
	assert.deepEqual(told().slice(7), [NEAR("spring", "1000", "1200"), ...REACHED("spring", "1000", "900")]);
});

test("with capPerCampaign under Meta's spend_cap, or no spend_cap on Meta, the notices are for capPerCampaign", async (t) => {
	const { capped, told, spend, holds, graph } = await load(t);
	for (const spent of ["400", "500"]) {
		spend.warsaw = spent;
		await capped(500)();
	}
	assert.deepEqual(told(), [NEAR("spring", "400", "500"), ...REACHED("spring", "500", "500")]);
	await holds("0");
	spend.warsaw = "800";
	await capped(1000)();
	assert.deepEqual(told().slice(3), [NEAR("spring", "800", "1000")]);
	// Meta's answer without the field is no spend_cap either: 900 is told of the cap raised to 1100, not of a limit of nothing.
	graph.scripted.set("campaign-read", { status: 200, body: { id: "1" } });
	spend.warsaw = "900";
	await capped(1100)();
	assert.deepEqual(told().slice(4), [NEAR("spring", "900", "1100")]);
});

const REFUSED = "marketing-meta: the money watch of shop/spring: instance (unnamed): error 2 for campaign shop/spring: Service temporarily unavailable: A title: A message";

test("with the read of spend_cap refused the notices for capPerCampaign are still sent, and each failed read is logged", async (t) => {
	const { capped, told, spend, graph, errors, folder } = await load(t);
	graph.scripted.set("campaign-read", graphError(500, 2, "Service temporarily unavailable"));
	for (const spent of ["800", "800", "1000", "1000"]) {
		spend.warsaw = spent;
		await capped(1000)();
	}
	assert.deepEqual(told(), [NEAR("spring", "800", "1000"), ...REACHED("spring", "1000", "1000")]);
	// A watch.json written before Meta's spend_cap was kept holds none, as no watch.json holds none.
	writeFileSync(join(folder("spring"), "watch.json"), JSON.stringify({ near: false, reached: false, disapproved: [] }));
	await capped(1000)();
	assert.deepEqual(told().slice(3), REACHED("spring", "1000", "1000"));
	assert.deepEqual(errors, [REFUSED, REFUSED, REFUSED, REFUSED, REFUSED]);
});

test("a refused read of spend_cap goes by the one last read, so nothing is told twice", async (t) => {
	const { capped, told, spend, graph, errors } = await load(t);
	spend.warsaw = "600";
	// 600 is over 80% of 700: judged by 700 alone it would be told again, and Meta's again after that.
	await capped(700)();
	graph.scripted.set("campaign-read", graphError(500, 2, "Service temporarily unavailable"));
	await capped(700)();
	graph.scripted.delete("campaign-read");
	await capped(700)();
	assert.deepEqual(told(), REACHED("spring", "600", "600", META("600")));
	assert.deepEqual(errors, [REFUSED]);
});

// A watch.json as AR0845 wrote it names no cap.
const legacy = (folder: string, near: boolean, reached: boolean) => writeFileSync(join(folder, "watch.json"), JSON.stringify({ near, reached, disapproved: [] }));

test("a watch.json without its cap does not repeat what was told where the spend is still at that mark, and records today's cap", async (t) => {
	const { watch, capped, told, spend, folder, holds } = await load(t);
	// Exactly at the marks: 80% told stays told, 100% told stays told.
	legacy(folder("spring"), true, false);
	spend.warsaw = "480";
	await watch();
	assert.deepEqual(told(), []);
	spend.warsaw = "600";
	await watch();
	assert.deepEqual(told(), REACHED("spring", "600"), "100% was not told yet");
	legacy(folder("spring"), true, true);
	await watch();
	assert.deepEqual(told().length, 2);
	// The cap is recorded now, so a later raise is told, though the spend alone would not show it.
	await holds("200000");
	spend.warsaw = "850";
	await capped(1000)();
	assert.deepEqual(told().slice(2), [NEAR("spring", "850", "1000")]);
});

test("a watch.json without its cap whose mark the spend is under was told for a lower cap: the new one is told", async (t) => {
	const { capped, told, spend, folder, holds } = await load(t);
	await holds("200000");
	legacy(folder("spring"), true, false);
	spend.warsaw = "479";
	await capped(600)();
	spend.warsaw = "480";
	await capped(600)();
	assert.deepEqual(told(), [NEAR("spring", "480")]);
	// 100% told for 600, the cap now 700: 600 is over 80% of it.
	legacy(folder("spring"), true, true);
	spend.warsaw = "600";
	await capped(700)();
	await capped(700)();
	assert.deepEqual(told().slice(1), [NEAR("spring", "600", "700")]);
});

test("a watch.json without its cap, the cap since raised over Meta's spend_cap, is told of Meta's limit once", async (t) => {
	const { capped, told, spend, folder } = await load(t);
	legacy(folder("spring"), true, true);
	spend.warsaw = "600";
	await capped(1000)();
	await capped(1000)();
	assert.deepEqual(told(), REACHED("spring", "600", "600", META("600")));
});
