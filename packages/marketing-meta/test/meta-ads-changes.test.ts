import assert from "node:assert/strict";
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import type { Kept } from "../src/ads-campaign.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ACCOUNT, ADS_TOKEN, fakeGraph, graphError, PAGE, PAGE_TOKEN, split, TOKEN } from "./fake-graph.ts";

// `arthur meta ads pause|resume|budget|add|end` on the fake host and its clock, against the fake Marketing API
// (spec/roadmap.md, entry 128): every change of a started campaign only on the owner's recorded `outside` decision for
// that exact change, the money checked before a budget, an ad added paused, an ended campaign changed no more. No test
// reaches the real Meta API, and none moves money. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN, ARTHUR_MARKETING_META_ADS_TOKEN: ADS_TOKEN };
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]);
const PATH = "marketing/ads/spring.json";
const AD_SET = { places: { countries: ["PL"] }, age: [18, 65], placements: "auto" };
const AD = { text: "Spring sale", picture: "marketing/ads/a1.jpg", link: "https://acme.example/" };
// 14 days, 2026-12-20 to 2027-01-03: at most 400 + 14 * 10 = 540 PLN, under the piece's 600.
const BRIEF = {
	name: "spring",
	objective: "OUTCOME_TRAFFIC",
	special: [],
	start: "2026-12-20",
	end: "2027-01-03",
	adSets: [
		{ ...AD_SET, name: "warsaw", budget: { total: 400 }, optimize: "LANDING_PAGE_VIEWS" },
		{ ...AD_SET, name: "krakow", budget: { daily: 10 }, optimize: "LINK_CLICKS" },
	],
	ads: [
		{ ...AD, name: "a1", adSet: "warsaw" },
		{ ...AD, name: "a2", adSet: "krakow" },
	],
};

type Setup = { readonly graph?: Parameters<typeof fakeGraph>[1]; readonly start?: boolean };

// The plugin on the fake host with `spring` created and, unless `start` is false, started on the owner's yes; the clock
// stands at 2026-12-22 12:00 UTC, 11.5 days before the end. `gate` plays decision-use.ts: `why` its refusal, `approved`
// the one key it lets through.
async function load(t: TestContext, { graph: options = {}, start = true }: Setup = {}) {
	const graph = await fakeGraph(t, options);
	const checkout = realpathSync(temporaryFolder());
	mkdirSync(join(checkout, "marketing", "ads"), { recursive: true });
	writeFileSync(join(checkout, "marketing", "ads", "a1.jpg"), JPEG);
	writeFileSync(join(checkout, PATH), JSON.stringify(BRIEF));
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN" }], apiUrl: graph.url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", path: checkout, pieces: marketingMeta.project({ page: PAGE.id, ads: { account: ACCOUNT.id, capPerCampaign: 600, payor: "Acme sp. z o.o.", beneficiary: "Acme" } }) }]);
	const gate = { why: "", approved: undefined as string | undefined };
	const uses: { readonly id: string; readonly what: string; readonly kind: string; readonly use: string; readonly project: string }[] = [];
	fake.provide("decision.owner", (use: (typeof uses)[number]) => {
		uses.push(use);
		if (gate.approved !== undefined && use.what !== gate.approved) return `${use.id} lets through ${gate.approved}, not ${use.what}`;
		return gate.why;
	});
	fake.setNow(new Date("2026-12-22T12:00:00Z"));
	await fake.setup(plugin);
	const meta = fake.commands.find((each) => each.name === "meta");
	const run = async (...args: string[]) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await meta?.run({ args, project: "shop" });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	assert.equal((await run("ads", "create", PATH)).code, 0);
	if (start) assert.equal((await run("ads", "start", "spring", "--decision", "SH-D0")).code, 0);
	graph.seen.length = 0;
	uses.length = 0;
	const path = join(fake.host.folder, "ads", "shop", "spring", "campaign.json");
	const record = (): Kept => JSON.parse(readFileSync(path, "utf8")) as Kept;
	// Another process writing the record, as a second command would.
	const rewrite = (change: (kept: Kept) => Kept) => writeFileSync(path, JSON.stringify(change(record())));
	// The key the ask line names, which the owner's yes would approve.
	const key = async (...args: string[]) => {
		const { code, out } = await run("ads", ...args);
		assert.equal(code, 1, out);
		return /--what '([^']+)'/.exec(out)?.[1] ?? "";
	};
	const posts = () => graph.seen.filter((each) => each.method === "POST").map(({ path, fields }) => [path.replace("/v27.0/", ""), fields]);
	const read = async (path: string) => (await (await fetch(`${graph.url}/${path}`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json()) as Record<string, unknown>;
	const file = (name: string, content: string | Buffer) => {
		writeFileSync(join(checkout, name), content);
		return join(checkout, name);
	};
	const setNow = fake.setNow.bind(fake);
	return { graph, run, key, gate, uses, record, rewrite, setNow, posts, read, file, checkout };
}

// A refusal: one line, never a token.
async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	for (const secret of [TOKEN, PAGE_TOKEN, ADS_TOKEN]) assert.ok(!error.message.includes(secret), `a token appears in: ${error.message}`);
	return error.message;
}

test("ads pause and resume send nothing without --decision; with the owner's yes to that key the one ad is PAUSED or ACTIVE", async (t) => {
	const { run, key, uses, record, posts, gate } = await load(t);
	const pause = await key("pause", "spring", "a2");
	assert.match(pause, /^meta ads pause shop\/spring\/a2 [0-9a-f]{12}$/);
	const bare = await run("ads", "pause", "spring", "a2");
	assert.equal(bare.out.split("\n")[1], `arthur decision ask --kind outside --what '${pause}' --question '<what he decides>' --option '<the approval>' --project shop`);
	assert.deepEqual([posts(), uses], [[], []], "nothing sent, no decision asked");
	gate.approved = pause;
	assert.deepEqual(await run("ads", "pause", "spring", "a2", "--decision", "SH-D1"), { code: 0, out: "ad a2 of campaign shop/spring paused", err: "" });
	assert.deepEqual(uses, [{ id: "SH-D1", what: pause, kind: "outside", use: "meta ads pause shop/spring/a2", project: "shop" }]);
	assert.deepEqual(posts(), [[record().ids.ads.a2, { status: "PAUSED" }]]);
	// The pause's yes is not a resume's: the verb is in the key.
	assert.match(await refusal(run("ads", "resume", "spring", "a2", "--decision", "SH-D1")), /lets through meta ads pause .*, not meta ads resume shop\/spring\/a2 /);
	gate.approved = undefined;
	const resume = await key("resume", "spring", "a2");
	assert.match(resume, /^meta ads resume shop\/spring\/a2 [0-9a-f]{12}$/);
	gate.approved = resume;
	const resumed = await run("ads", "resume", "spring", "a2", "--decision", "SH-D2");
	assert.equal(resumed.out, "ad a2 of campaign shop/spring set ACTIVE: it delivers once Meta approves it, while its ad set and campaign are active");
	assert.deepEqual(posts().at(-1), [record().ids.ads.a2, { status: "ACTIVE" }]);
	assert.equal(posts().length, 2, "a refused change sent nothing");
});

test("a change whose target changed on Meta since it was asked makes another key and sends nothing, for each verb", async (t) => {
	const { graph, run, key, gate, record, posts, read } = await load(t);
	const kept = record();
	const creative = await read(kept.ids.creatives.a1 ?? "");
	const spec = creative.object_story_spec as { link_data: Record<string, unknown> };
	const sets = (await read(`${kept.ids.campaign}/adsets`)).data as Record<string, unknown>[];
	const campaign = await read(kept.ids.campaign ?? "");
	const cases = [
		[["pause", "spring", "a1"], "creative-read", { ...creative, object_story_spec: { ...spec, link_data: { ...spec.link_data, message: "Other words" } } }],
		[["resume", "spring", "a1"], "creative-read", { ...creative, url_tags: "utm_source=elsewhere" }],
		[["budget", "spring", "warsaw", "300"], "campaign-adsets", { data: sets.map((set) => ({ ...set, targeting: { age_min: 21 } })) }],
		[["end", "spring"], "campaign-read", { ...campaign, spend_cap: "90000" }],
	] as const;
	for (const [args, route, changed] of cases) {
		gate.approved = await key(...args);
		graph.scripted.set(route, { status: 200, body: changed });
		assert.match(await refusal(run("ads", ...args, "--decision", "SH-D1")), /lets through/, `${args[0]} after ${route} changed`);
		graph.scripted.delete(route);
	}
	assert.deepEqual(posts(), []);
	assert.equal(record().state, "started");
});

test("a decision the log refuses (used, another project or kind) sends nothing, for each verb", async (t) => {
	const { run, gate, posts, record } = await load(t);
	for (const why of ["SH-D1 was used already (meta ads pause shop/spring/a1); ask the owner again", "SH-D1 is in acme's log, not project shop's: ask with --project shop", "SH-D1 is a plan question, not outside: x takes an outside decision"]) {
		gate.why = why;
		for (const args of [["pause", "spring", "a1"], ["resume", "spring", "a1"], ["budget", "spring", "warsaw", "300"], ["end", "spring"]]) assert.equal(await refusal(run("ads", ...args, "--decision", "SH-D1")), why, args.join(" "));
	}
	assert.deepEqual(posts(), []);
	assert.equal(record().state, "started");
});

test("ads budget checks the money first: what is spent plus what can still be spent within the cap, each daily share at Meta's minimum", async (t) => {
	// warsaw (total) spent 100 PLN, krakow (10 a day) 30 PLN; 11.5 days left count as 12.
	const { run, key, gate, posts, record, graph } = await load(t, { graph: { spend: { warsaw: "100", krakow: "30" } } });
	const sets = record().ids.adSets;
	// 130 spent + (450 - 100) left of warsaw + 12 * 10 of krakow = 600, the cap itself.
	gate.approved = await key("budget", "spring", "warsaw", "450");
	assert.match(gate.approved, /^meta ads budget shop\/spring\/warsaw 450 PLN [0-9a-f]{12}$/);
	assert.match(graph.seen.find(({ path }) => path.endsWith("/insights"))?.query.date_preset ?? "", /^maximum$/, "the whole run, not Meta's default 30 days");
	const both = "over shop's cap of 600 PLN per campaign (capPerCampaign) and over the 600 PLN Meta stops it at (spend_cap, set when the campaign was created; no command raises it)";
	assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", "450.01", "--decision", "SH-D1")), `campaign shop/spring could then spend 600.01 PLN, 130 PLN spent already and 470.01 PLN more, ${both}`);
	// Another amount than the one he said yes to, within the cap, is another key.
	assert.match(await refusal(run("ads", "budget", "spring", "warsaw", "440", "--decision", "SH-D1")), /lets through meta ads budget shop\/spring\/warsaw 450 PLN .*, not .* 440 PLN /);
	assert.deepEqual(posts(), []);
	assert.deepEqual(await run("ads", "budget", "spring", "warsaw", "450", "--decision", "SH-D1"), { code: 0, out: "ad set warsaw of campaign shop/spring: total budget 450 PLN (was 400 PLN)", err: "" });
	assert.deepEqual(posts(), [[sets.warsaw, { lifetime_budget: "45000" }]]);
	// A daily budget counts for each of the 12 days left: 130 + 350 + 12 * 10 = 600 as it stands, 14.16 more is over.
	gate.approved = undefined;
	assert.equal(await refusal(run("ads", "budget", "spring", "krakow", "10.01", "--decision", "SH-D2")), `campaign shop/spring could then spend 600.12 PLN, 130 PLN spent already and 470.12 PLN more, ${both}`);
	gate.approved = await key("budget", "spring", "krakow", "8.5");
	assert.equal((await run("ads", "budget", "spring", "krakow", "8.5", "--decision", "SH-D2")).out, "ad set krakow of campaign shop/spring: daily budget 8.5 PLN (was 10 PLN)");
	assert.deepEqual(posts().at(-1), [sets.krakow, { daily_budget: "850" }]);
});

test("ads budget refuses a share under min_daily_budget, a word that is no amount and an ad set with no end, before the decision", async (t) => {
	const { run, uses, posts, graph, read, record } = await load(t);
	assert.equal(await refusal(run("ads", "budget", "spring", "krakow", "0.99", "--decision", "SH-D1")), "ad set krakow's daily share would be 0.99 PLN, below the account's minimum of 1 PLN a day (min_daily_budget)");
	// A total budget is shared over the ad set's 14 days: 13.9 PLN is 0.99 a day.
	assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", "13.9", "--decision", "SH-D1")), "ad set warsaw's daily share would be 0.99 PLN, below the account's minimum of 1 PLN a day (min_daily_budget)");
	assert.equal((await run("ads", "budget", "spring", "warsaw", "14")).code, 1, "1 PLN a day is at the minimum: the ask line");
	for (const word of ["0", "0.00", "-5", "much", "1.234", "1e3"]) assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", word, "--decision", "SH-D1")), `${word} is not a budget: a positive amount in the account's currency, such as 500 or 12.50`);
	const sets = (await read(`${record().ids.campaign}/adsets`)).data as Record<string, unknown>[];
	graph.scripted.set("campaign-adsets", { status: 200, body: { data: sets.map((set) => ({ ...set, end_time: "" })) } });
	assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", "300", "--decision", "SH-D1")), "ad set krakow of campaign shop/spring has no end on Meta, so what it can spend is unknown; give it one, or end the campaign");
	graph.scripted.set("campaign-adsets", { status: 200, body: { data: sets.filter((set) => set.name !== "warsaw") } });
	assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", "300", "--decision", "SH-D1")), "Meta holds no ad set warsaw in campaign shop/spring; arthur meta ads show spring prints what it holds");
	assert.deepEqual([posts(), uses], [[], []]);
});

test("Meta's refusals of a budget, under 110% of the spend or a fifth change within an hour, are shown with Meta's line", async (t) => {
	const { run, graph, uses } = await load(t, { graph: { spend: { warsaw: "100" } } });
	// The ad set reference's rule; the message is a sample, Meta's words.
	graph.scripted.set("object-update", graphError(400, 100, "Invalid parameter", 1885650, undefined, { title: "Budget too low", msg: "The new budget must be at least 10% greater than the amount spent." }));
	assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", "105", "--decision", "SH-D1")), "instance (unnamed): error 100 for the budget of the ad set warsaw of shop/spring: Invalid parameter: Budget too low: The new budget must be at least 10% greater than the amount spent.");
	// The rate-limiting page's code and message.
	graph.scripted.set("object-update", graphError(400, 613, "You can only change your ad set budget 4 times per hour. Please wait to make more changes.", 1487632));
	assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", "300", "--decision", "SH-D2")), "instance (unnamed): rate limited (error 613) for the budget of the ad set warsaw of shop/spring: wait an hour, then try again: You can only change your ad set budget 4 times per hour. Please wait to make more changes.");
	assert.equal(uses.length, 2, "each was asked of the owner's decision, which Meta's refusal uses up");
});

test("ads resume of an ad Meta disapproved is refused with Meta's reasons, before the decision and with nothing sent", async (t) => {
	const effective: Record<string, string> = {};
	const feedback: Record<string, unknown> = {};
	const { run, uses, posts } = await load(t, { graph: { effective, feedback } });
	effective.a1 = "DISAPPROVED";
	feedback.a1 = { global: { "Personal attributes": "Your ad asserts a personal attribute." }, placement_specific: { instagram: { "Text\non image": `Too much text ${ADS_TOKEN}` } } };
	const said = "ad a1 of campaign shop/spring was disapproved by Meta (Personal attributes: Your ad asserts a personal attribute.; Texton image: Too much text [token]): it is not resumed; arthur meta ads add makes a new one";
	assert.equal(await refusal(run("ads", "resume", "spring", "a1")), said);
	assert.equal(await refusal(run("ads", "resume", "spring", "a1", "--decision", "SH-D1")), said);
	delete feedback.a1;
	assert.equal(await refusal(run("ads", "resume", "spring", "a1")), "ad a1 of campaign shop/spring was disapproved by Meta (Meta gave no reason): it is not resumed; arthur meta ads add makes a new one");
	feedback.a1 = { global: { Long: "x".repeat(400) } };
	assert.equal(await refusal(run("ads", "resume", "spring", "a1")), `ad a1 of campaign shop/spring was disapproved by Meta (Long: ${"x".repeat(294)}): it is not resumed; arthur meta ads add makes a new one`);
	assert.deepEqual([posts(), uses], [[], []]);
	// A disapproved ad may still be paused.
	assert.equal((await run("ads", "pause", "spring", "a1")).code, 1);
});

test("an ad set's name echoing a token, control characters splitting it, shows [token] in the line of a budget refused for no end (AR0870)", async (t) => {
	const { run, graph, read, record } = await load(t);
	const sets = (await read(`${record().ids.campaign}/adsets`)).data as Record<string, unknown>[];
	graph.scripted.set("campaign-adsets", { status: 200, body: { data: sets.map((set) => ({ ...set, end_time: "", name: set.name === "krakow" ? `${split(ADS_TOKEN)} ${split(TOKEN)}` : set.name })) } });
	assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", "300", "--decision", "SH-D1")), "ad set [token] [token] of campaign shop/spring has no end on Meta, so what it can spend is unknown; give it one, or end the campaign");
});

test("ads add names the status of an ad its record lacks with any token in it [token] (AR0870)", async (t) => {
	const { run, graph, file } = await load(t);
	graph.scripted.set("campaign-ads", { status: 200, body: { data: [{ name: "a3", status: split(ADS_TOKEN), adset_id: "1", creative: { id: "2" }, id: "3" }] } });
	const added = run("ads", "add", "spring", "warsaw", "--name", "a3", "--text-file", file("new.txt", "New"), "--picture", file("new.jpg", JPEG), "--link", "https://acme.example/");
	assert.equal(await refusal(added), "Meta holds an ad a3 of campaign shop/spring that its record lacks, [token] and not PAUSED; delete in Ads Manager and run this again, or give the new one another name");
});

test("ads end pauses the campaign for good on the owner's yes; no verb changes it again", async (t) => {
	const { run, key, gate, uses, posts, record, graph } = await load(t);
	gate.approved = await key("end", "spring");
	assert.match(gate.approved, /^meta ads end shop\/spring [0-9a-f]{12}$/);
	assert.deepEqual(await run("ads", "end", "spring", "--decision", "SH-D1"), { code: 0, out: "campaign shop/spring ended: paused on Meta for good; arthur meta ads stats spring still reads its numbers", err: "" });
	assert.deepEqual(posts(), [[record().ids.campaign, { status: "PAUSED" }]]);
	assert.equal(record().state, "ended");
	graph.seen.length = 0;
	uses.length = 0;
	const again = "campaign shop/spring is ended: nothing of it changes again";
	for (const args of [["end", "spring"], ["pause", "spring", "a1"], ["resume", "spring", "a1"], ["budget", "spring", "warsaw", "300"]]) assert.equal(await refusal(run("ads", ...args, "--decision", "SH-D2")), again, args.join(" "));
	assert.equal(await refusal(run("ads", "add", "spring", "warsaw", "--name", "a3", "--text-file", "x", "--picture", "y", "--link", "https://acme.example/")), again);
	assert.equal(await refusal(run("ads", "start", "spring", "--decision", "SH-D2")), "campaign shop/spring is ended: it is never started again; a new campaign needs a new name");
	assert.equal(await refusal(run("ads", "discard", "spring")), "campaign shop/spring was started: discard deletes only a campaign never started");
	assert.equal(await refusal(run("ads", "create", PATH)), "campaign shop/spring was started already; a new campaign needs a new name");
	assert.deepEqual([graph.seen, uses], [[], []], "nothing is asked of Meta or of the owner's decisions");
	assert.match((await run("ads", "status")).out, /campaign spring: ended/);
	assert.doesNotMatch((await run("ads", "show", "spring")).out, /^key:/m, "an ended campaign has no key to start it");
	assert.equal(record().state, "ended");
});

test("an end Meta does not confirm leaves the campaign started, to be ended again", async (t) => {
	const { run, record, graph } = await load(t);
	graph.scripted.set("campaign-update", "not-json");
	assert.match(await refusal(run("ads", "end", "spring", "--decision", "SH-D1")), /the answer for campaign shop\/spring is not JSON/);
	assert.equal(record().state, "started");
});

test("a start whose last POST Meta never answered is recorded started, so it is watched and can be ended or started anew; a refused one stays paused", async (t) => {
	const { run, record, graph } = await load(t, { start: false });
	graph.scripted.set("campaign-update", graphError(400, 100, "Invalid parameter"));
	await refusal(run("ads", "start", "spring", "--decision", "SH-D1"));
	assert.equal(record().state, "paused");
	graph.scripted.set("campaign-update", "not-json");
	await refusal(run("ads", "start", "spring", "--decision", "SH-D2"));
	assert.equal(record().state, "started");
	// Meta still shows it paused: the key to start it is shown, and a new yes starts it.
	assert.match((await run("ads", "show", "spring")).out, /^key: meta ads start shop\/spring [0-9a-f]{12}$/m);
	graph.scripted.delete("campaign-update");
	assert.equal((await run("ads", "start", "spring", "--decision", "SH-D3")).code, 0);
	assert.doesNotMatch((await run("ads", "show", "spring")).out, /^key:/m, "a running campaign has no key to start it");
	assert.equal(await refusal(run("ads", "start", "spring", "--decision", "SH-D4")), "campaign shop/spring is started already");
});

const ADS_MANAGER = "turn it on in Ads Manager, Arthur has no command for it";
const ONLY_CAMPAIGN = "campaign shop/spring started: only the campaign went ACTIVE, each ad set and ad left as it was; Meta now reviews each ad before it delivers";

test("after a first start whose campaign POST Meta refused, an ad set and an ad paused by hand stay paused, and the next start names them (AR0872)", async (t) => {
	const { run, key, gate, record, graph, posts } = await load(t, { start: false });
	const { ids } = record();
	graph.scripted.set("campaign-update", graphError(400, 100, "Invalid parameter"));
	await refusal(run("ads", "start", "spring", "--decision", "SH-D1"));
	assert.equal(record().state, "paused");
	graph.scripted.delete("campaign-update");
	await byHand(graph, ids.adSets.warsaw ?? "", { status: "PAUSED" });
	await byHand(graph, ids.ads.a2 ?? "", { status: "PAUSED" });
	const shown = (await run("ads", "show", "spring")).out.split("\n");
	assert.deepEqual(shown.slice(-3, -1), [`ad set warsaw stays paused: ads start does not turn it on; ${ADS_MANAGER}`, "ad a2 stays paused: ads start does not turn it on"]);
	const asked = (await run("ads", "start", "spring")).out;
	assert.match(asked, /--question '<what he decides> \(ad set warsaw stays paused, to be turned on in Ads Manager; ad a2 stays paused\)'/);
	gate.approved = await key("start", "spring");
	graph.seen.length = 0;
	const started = await run("ads", "start", "spring", "--decision", "SH-D2");
	assert.deepEqual(started.out.split("\n"), [ONLY_CAMPAIGN, `ad set warsaw stays paused: ${ADS_MANAGER}`, "ad a2 stays paused: arthur meta ads resume spring <ad> starts one, on the owner's yes"]);
	assert.deepEqual(posts(), [[ids.campaign, { status: "ACTIVE" }]]);
	assert.equal(record().state, "started");
	assert.deepEqual(record().sent, [ids.ads.a1, ids.ads.a2, ids.adSets.warsaw, ids.adSets.krakow]);
});

test("after a first start that Meta refused at a later ad set, an earlier one paused by hand stays paused and the rest are turned on; a second failure keeps what was sent", async (t) => {
	const { run, record, graph, posts } = await load(t, { start: false });
	const { ids } = record();
	const krakow = `object-update:${ids.adSets.krakow}`;
	graph.scripted.set(krakow, graphError(400, 100, "Invalid parameter"));
	await refusal(run("ads", "start", "spring", "--decision", "SH-D1"));
	graph.scripted.delete(krakow);
	await byHand(graph, ids.adSets.warsaw ?? "", { status: "PAUSED" });
	// Meta refused krakow's, which turned nothing on: the second start sends it again, and is refused at the campaign.
	graph.scripted.set("campaign-update", graphError(400, 100, "Invalid parameter"));
	graph.seen.length = 0;
	await refusal(run("ads", "start", "spring", "--decision", "SH-D2"));
	assert.deepEqual(posts(), [[ids.adSets.krakow, { status: "ACTIVE" }], [ids.campaign, { status: "ACTIVE" }]]);
	assert.deepEqual(record().sent, [ids.ads.a1, ids.ads.a2, ids.adSets.warsaw, ids.adSets.krakow]);
	graph.scripted.delete("campaign-update");
	graph.seen.length = 0;
	const started = await run("ads", "start", "spring", "--decision", "SH-D3");
	assert.deepEqual(started.out.split("\n"), [ONLY_CAMPAIGN, `ad set warsaw stays paused: ${ADS_MANAGER}`]);
	assert.deepEqual(posts(), [[ids.campaign, { status: "ACTIVE" }]]);
});

test("an ACTIVE is recorded before its POST, so one Meta never answered counts as sent; the next start leaves it and turns on those never reached", async (t) => {
	const { run, record, graph, posts } = await load(t, { start: false });
	const { ids } = record();
	const warsaw = `object-update:${ids.adSets.warsaw}`;
	// Read while the POST is in flight: a process killed then must leave the id behind.
	let noted: readonly string[] | undefined;
	graph.scripted.set(warsaw, { pages: () => ((noted = record().sent), "<html>not json</html>") });
	assert.match(await refusal(run("ads", "start", "spring", "--decision", "SH-D1")), /is not JSON/);
	assert.deepEqual([noted, record().sent], [[ids.ads.a1, ids.ads.a2, ids.adSets.warsaw], [ids.ads.a1, ids.ads.a2, ids.adSets.warsaw]]);
	graph.scripted.delete(warsaw);
	graph.seen.length = 0;
	const started = await run("ads", "start", "spring", "--decision", "SH-D2");
	assert.deepEqual(started.out.split("\n"), [
		"campaign shop/spring started: the ads and ad sets no earlier start had sent ACTIVE went ACTIVE first, the campaign last, each other one left as it was; Meta now reviews each ad before it delivers",
		`ad set warsaw stays paused: ${ADS_MANAGER}`,
	]);
	assert.deepEqual(posts(), [[ids.adSets.krakow, { status: "ACTIVE" }], [ids.campaign, { status: "ACTIVE" }]]);
});

test("what another command writes into `sent` while a start waits for Meta is kept, after an answer and after a refusal", async (t) => {
	const { run, record, rewrite, graph } = await load(t, { start: false });
	const { ids } = record();
	const meanwhile = (id: string) => rewrite((kept) => ({ ...kept, sent: [...(kept.sent ?? []), id] }));
	graph.scripted.set(`object-update:${ids.adSets.warsaw}`, { pages: () => (meanwhile("98"), { success: true }) });
	// The refusal's status is read as the fake answers: the other command writes after krakow's id, while its POST waits.
	const { status, body } = graphError(400, 100, "Invalid parameter");
	graph.scripted.set(`object-update:${ids.adSets.krakow}`, { body, get status() { return meanwhile("99"), status; } });
	await refusal(run("ads", "start", "spring", "--decision", "SH-D1"));
	assert.deepEqual(record().sent, [ids.ads.a1, ids.ads.a2, ids.adSets.warsaw, "98", "99"]);
});

test("a record without `sent`, written before AR0872, reads as before; a `sent` that is no list is a broken record", async (t) => {
	const { run, record, rewrite, graph, posts } = await load(t);
	const { ids } = record();
	rewrite(({ sent: _, ...kept }) => kept);
	await byHand(graph, ids.campaign ?? "", { status: "PAUSED" });
	await byHand(graph, ids.adSets.warsaw ?? "", { status: "PAUSED" });
	graph.seen.length = 0;
	const started = await run("ads", "start", "spring", "--decision", "SH-D1");
	assert.deepEqual(started.out.split("\n"), [ONLY_CAMPAIGN, `ad set warsaw stays paused: ${ADS_MANAGER}`]);
	assert.deepEqual([posts(), record().sent], [[[ids.campaign, { status: "ACTIVE" }]], undefined]);
	rewrite((kept) => ({ ...kept, sent: "all" }) as unknown as typeof kept);
	assert.match(await refusal(run("ads", "show", "spring")), /^campaign shop\/spring has a broken record: /);
});

test("a campaign never started is not paused, resumed, given a budget or ended; an unknown ad or ad set is refused", async (t) => {
	const paused = await load(t, { start: false });
	const never = "campaign shop/spring was never started, nothing of it runs: arthur meta ads start spring starts it";
	for (const args of [["end", "spring"], ["pause", "spring", "a1"], ["resume", "spring", "a1"], ["budget", "spring", "warsaw", "300"]]) assert.equal(await refusal(paused.run("ads", ...args, "--decision", "SH-D1")), never, args.join(" "));
	assert.deepEqual([paused.graph.seen, paused.uses], [[], []]);
	const { run, graph, uses } = await load(t);
	for (const word of ["a9", "constructor", "toString"]) assert.equal(await refusal(run("ads", "pause", "spring", word, "--decision", "SH-D1")), `campaign shop/spring has no ad ${word}; arthur meta ads show spring lists them`);
	assert.equal(await refusal(run("ads", "budget", "spring", "a1", "300", "--decision", "SH-D1")), "campaign shop/spring has no ad set a1; arthur meta ads show spring lists them");
	assert.equal(await refusal(run("ads", "end", "summer", "--decision", "SH-D1")), "project shop has no campaign summer; arthur meta ads create <brief> makes one, arthur meta ads status lists them");
	assert.deepEqual([graph.seen, uses], [[], []]);
});

test("a campaign not finished creating is not changed or added to", async (t) => {
	const { run, graph } = await load(t, { start: false });
	await run("ads", "discard", "spring");
	graph.scripted.set("adset-create", graphError(400, 613, "Calls to this api have exceeded the rate limit."));
	await refusal(run("ads", "create", PATH));
	const unfinished = `campaign shop/spring is not finished creating: run arthur meta ads create ${PATH} again, or discard it`;
	for (const args of [["end", "spring"], ["add", "spring", "warsaw", "--name", "a3", "--text-file", "x", "--picture", "y", "--link", "https://acme.example/"]]) assert.equal(await refusal(run("ads", ...args)), unfinished, args[0]);
});

test("ads add creates the ad PAUSED with its UTM tags without a decision; show prints it, and resume starts it on the owner's yes", async (t) => {
	const { run, key, gate, uses, posts, record, file, graph } = await load(t);
	const text = file("new.txt", "Mats at half price");
	const picture = file("new.jpg", Buffer.concat([JPEG, Buffer.from([2])]));
	const added = await run("ads", "add", "spring", "warsaw", "--name", "a3", "--text-file", text, "--picture", picture, "--link", "https://acme.example/mats", "--headline", "Mats", "--button", "SHOP_NOW");
	const kept = record();
	assert.deepEqual(added.out.split("\n"), [
		`ad a3 of campaign shop/spring: created paused in ad set warsaw (${kept.ids.ads.a3}); arthur meta ads resume spring a3 starts it, on the owner's yes`,
		"arthur meta ads show spring prints it as Meta holds it, with its preview link",
	]);
	assert.deepEqual(uses, []);
	const [image, creative, ad] = posts();
	assert.deepEqual([image?.[0], creative?.[0], ad?.[0]], [`${ACCOUNT.id}/adimages`, `${ACCOUNT.id}/adcreatives`, `${ACCOUNT.id}/ads`]);
	assert.deepEqual(image?.[1], { bytes: Buffer.concat([JPEG, Buffer.from([2])]).toString("base64") });
	const form = creative?.[1] as Record<string, string>;
	assert.equal(form.url_tags, "utm_source=meta&utm_medium=paid&utm_campaign=spring&utm_content=a3");
	assert.deepEqual(JSON.parse(form.object_story_spec ?? "{}"), { page_id: PAGE.id, link_data: { message: "Mats at half price", link: "https://acme.example/mats", name: "Mats", image_hash: kept.ids.images[picture], call_to_action: { type: "SHOP_NOW" } } });
	assert.deepEqual(ad?.[1], { name: "a3", adset_id: kept.ids.adSets.warsaw, creative: JSON.stringify({ creative_id: kept.ids.creatives.a3 }), status: "PAUSED" });
	assert.equal(kept.state, "started");
	assert.match((await run("ads", "show", "spring")).out, new RegExp(`^ad a3: PAUSED, headline Mats, button SHOP_NOW\\n {2}text: Mats at half price\\n.*\\n {2}picture: ${picture} `, "m"));
	gate.approved = await key("resume", "spring", "a3");
	graph.seen.length = 0;
	assert.equal((await run("ads", "resume", "spring", "a3", "--decision", "SH-D1")).code, 0);
	assert.deepEqual(posts(), [[kept.ids.ads.a3, { status: "ACTIVE" }]]);
});

test("ads add to a campaign never started joins its start; a picture path holding another picture keeps both; a name like constructor is an ad like any", async (t) => {
	const { run, record, file, checkout, posts } = await load(t, { start: false });
	const text = file("new.txt", "New");
	const reused = join(checkout, "marketing", "ads", "a1.jpg");
	writeFileSync(reused, Buffer.concat([JPEG, Buffer.from([3])]));
	const added = await run("ads", "add", "spring", "krakow", "--name", "constructor", "--text-file", text, "--picture", reused, "--link", "https://acme.example/");
	assert.match(added.out, /created paused in ad set krakow \(\d+\); it starts with the campaign, on the owner's yes to arthur meta ads start spring$/m);
	const kept = record();
	assert.equal(kept.state, "paused");
	assert.deepEqual(Object.keys(kept.ids.ads), ["a1", "a2", "constructor"]);
	// The same path, another picture: the brief's picture keeps its entry, the new one gets its own.
	writeFileSync(reused, Buffer.concat([JPEG, Buffer.from([4])]));
	assert.equal((await run("ads", "add", "spring", "krakow", "--name", "a4", "--text-file", text, "--picture", reused, "--link", "https://acme.example/")).code, 0);
	assert.deepEqual(Object.keys(record().ids.images), ["marketing/ads/a1.jpg", reused, `${reused}#a4`]);
	assert.equal((await run("ads", "start", "spring", "--decision", "SH-D1")).code, 0);
	assert.equal(posts().filter(([, fields]) => (fields as Record<string, string>).status === "ACTIVE").length, 4 + 2 + 1, "the added ads start with the rest");
});

test("ads add checks the ad before any request", async (t) => {
	const { run, graph, file } = await load(t);
	const [text, empty, picture] = [file("new.txt", "New"), file("empty.txt", " \n"), file("new.jpg", JPEG)];
	const png = file("new.png", Buffer.from([0x89, 0x50, 0x4e, 0x47]));
	const huge = file("huge.jpg", Buffer.concat([JPEG, Buffer.alloc(8 * 1024 * 1024)]));
	const good = { "--name": "a3", "--text-file": text, "--picture": picture, "--link": "https://acme.example/" };
	const add = (adSet: string, change: Readonly<Record<string, string>>) => refusal(run("ads", "add", "spring", adSet, ...Object.entries({ ...good, ...change }).flat()));
	assert.equal(await add("gdansk", {}), "campaign shop/spring has no ad set gdansk; arthur meta ads show spring lists them");
	const rows: [Record<string, string>, string][] = [
		[{ "--name": "A3" }, "--name A3 is not a name: lowercase letters, digits and dashes, from a letter or digit, at most 40"],
		[{ "--name": "a1" }, "campaign shop/spring has an ad a1 already: give the new one its own name"],
		[{ "--text-file": empty }, `--text-file ${empty}: the ad's text is empty`],
		[{ "--text-file": "no-such-file" }, "--text-file no-such-file: cannot read it (ENOENT)"],
		[{ "--picture": "no-such-file" }, "--picture no-such-file: cannot read it (ENOENT)"],
		[{ "--picture": png }, `--picture ${png} is not a JPEG (its first bytes are not a JPEG's)`],
		[{ "--picture": huge }, `--picture ${huge} is 8.0 MB; at most 8 MB`],
		[{ "--link": "http://acme.example/" }, "--link is not an https URL"],
		[{ "--headline": " " }, "--headline is not a line of text"],
		[{ "--button": "sign up" }, "--button is not one of Meta's call-to-action types, written as SIGN_UP is"],
	];
	for (const [change, said] of rows) assert.equal(await add("warsaw", change), said);
	assert.deepEqual(graph.seen, []);
});

test("wrong words on the change verbs exit 2 with the usage, before Meta is asked", async (t) => {
	const { run, graph } = await load(t);
	const add = ["ads", "add", "spring", "warsaw", "--name", "a3", "--text-file", "t", "--picture", "p"];
	for (const args of [["ads", "pause", "spring"], ["ads", "resume", "spring", "a1", "extra"], ["ads", "budget", "spring", "warsaw"], ["ads", "budget", "spring", "warsaw", "--5"], ["ads", "end"], ["ads", "end", "spring", "a1"], add, [...add, "--link", "https://acme.example/", "--decision", "SH-D1"]])
		assert.equal((await run(...args)).code, 2, args.join(" "));
	assert.deepEqual(graph.seen, []);
});

test("ads budget counts a daily budget for the days from the later of now and the start to the end, and an overspent total budget as nothing left", async (t) => {
	const spend: Record<string, string> = {};
	const { run, key, setNow } = await load(t, { graph: { spend } });
	// Before the start all 14 days count: 400 + 14 * 14.28 = 599.92 fits, a grosz more a day does not.
	setNow(new Date("2026-12-10T00:00:00Z"));
	assert.match(await key("budget", "spring", "krakow", "14.28"), /\/krakow 14\.28 PLN /);
	assert.match(await refusal(run("ads", "budget", "spring", "krakow", "14.29")), /could then spend 600\.06 PLN/);
	// After the end no daily budget can spend: only warsaw's total is left to count.
	setNow(new Date("2027-01-05T00:00:00Z"));
	assert.match(await key("budget", "spring", "warsaw", "600"), /\/warsaw 600 PLN /);
	// warsaw spent 420 of its 400: that is 420 spent and nothing more, not minus 20.
	spend.warsaw = "420";
	setNow(new Date("2026-12-22T12:00:00Z"));
	assert.match(await key("budget", "spring", "krakow", "15"), /\/krakow 15 PLN /);
	assert.match(await refusal(run("ads", "budget", "spring", "krakow", "15.01")), /could then spend 600\.12 PLN, 420 PLN spent already and 180\.12 PLN more/);
});

test("a change one command records while another waits for Meta is kept: an add never undoes an end, an end never loses an added ad", async (t) => {
	const { run, graph, record, rewrite, file } = await load(t);
	const [text, picture] = [file("new.txt", "New"), file("new.jpg", JPEG)];
	graph.scripted.set("adimage-create", {
		pages: () => {
			rewrite((kept) => ({ ...kept, state: "ended" }));
			return { images: { bytes: { hash: "h1" } } };
		},
	});
	assert.equal((await run("ads", "add", "spring", "warsaw", "--name", "a3", "--text-file", text, "--picture", picture, "--link", "https://acme.example/")).code, 0);
	assert.deepEqual([record().state, Object.keys(record().ids.ads)], ["ended", ["a1", "a2", "a3"]]);
	rewrite((kept) => ({ ...kept, state: "started" }));
	graph.scripted.set("campaign-update", {
		pages: () => {
			rewrite((kept) => ({ ...kept, ids: { ...kept.ids, ads: { ...kept.ids.ads, a4: "99" } } }));
			return { success: true };
		},
	});
	assert.equal((await run("ads", "end", "spring", "--decision", "SH-D1")).code, 0);
	assert.deepEqual([record().state, Object.keys(record().ids.ads)], ["ended", ["a1", "a2", "a3", "a4"]]);
});

// A write on the fake as the owner makes it in Ads Manager.
async function byHand(graph: { readonly url: string }, id: string, fields: Readonly<Record<string, string>>) {
	const form = new FormData();
	for (const [name, value] of Object.entries(fields)) form.set(name, value);
	await fetch(`${graph.url}/${id}`, { method: "POST", headers: { Authorization: `Bearer ${ADS_TOKEN}` }, body: form });
}

test("ads start of a campaign started before leaves the paused ads paused and says so before and after; a resumed one stays ACTIVE", async (t) => {
	const { run, record, graph, posts, gate, key, read } = await load(t);
	const { ids } = record();
	const [a1, a2, campaign] = [ids.ads.a1 ?? "", ids.ads.a2 ?? "", ids.campaign ?? ""];
	const activated = () => posts().flatMap(([id, fields]) => ((fields as Record<string, string>).status === "ACTIVE" ? [id] : []));
	for (const ad of ["a1", "a2"]) assert.equal((await run("ads", "pause", "spring", ad, "--decision", "SH-D1")).code, 0);
	// The owner stopped the campaign in Ads Manager, so it can be started again.
	await byHand(graph, campaign, { status: "PAUSED" });
	assert.match((await run("ads", "show", "spring")).out, /^ads a1, a2 stay paused: ads start does not turn them on\nkey: /m);
	assert.equal((await run("ads", "resume", "spring", "a1", "--decision", "SH-D2")).code, 0);
	assert.match((await run("ads", "show", "spring")).out, /^ad a2 stays paused: ads start does not turn it on\nkey: /m);
	graph.seen.length = 0;
	const asked = await run("ads", "start", "spring");
	assert.match(asked.out.split("\n")[1] ?? "", /^arthur decision ask --kind outside --what 'meta ads start shop\/spring [0-9a-f]{12}' --question '<what he decides> \(ad a2 stays paused\)' --option '<the approval>' --project shop$/);
	gate.approved = await key("start", "spring");
	graph.seen.length = 0;
	assert.deepEqual((await run("ads", "start", "spring", "--decision", "SH-D3")).out.split("\n"), [
		"campaign shop/spring started: only the campaign went ACTIVE, each ad set and ad left as it was; Meta now reviews each ad before it delivers",
		"ad a2 stays paused: arthur meta ads resume spring <ad> starts one, on the owner's yes",
	]);
	// No ad set or ad is written: a pause made while the start runs is not undone either.
	assert.deepEqual(activated(), [campaign]);
	assert.deepEqual([(await read(a1)).status, (await read(a2)).status], ["ACTIVE", "PAUSED"]);
});

test("ads start of a campaign started before leaves an ad set paused in Ads Manager paused, and ads show, the ask line and the output name it", async (t) => {
	const { run, record, graph, posts, gate, key, read } = await load(t);
	const { ids } = record();
	const [warsaw, krakow, campaign] = [ids.adSets.warsaw ?? "", ids.adSets.krakow ?? "", ids.campaign ?? ""];
	await byHand(graph, krakow, { status: "PAUSED" });
	await byHand(graph, campaign, { status: "PAUSED" });
	graph.seen.length = 0;
	const shown = (await run("ads", "show", "spring")).out;
	assert.match(shown, /^ad set krakow stays paused: ads start does not turn it on; turn it on in Ads Manager, Arthur has no command for it\nkey: /m);
	assert.doesNotMatch(shown, /warsaw stays/);
	const asked = await run("ads", "start", "spring");
	assert.match(asked.out.split("\n")[1] ?? "", / --question '<what he decides> \(ad set krakow stays paused, to be turned on in Ads Manager\)' --option /);
	gate.approved = await key("start", "spring");
	graph.seen.length = 0;
	assert.deepEqual((await run("ads", "start", "spring", "--decision", "SH-D1")).out.split("\n"), [
		"campaign shop/spring started: only the campaign went ACTIVE, each ad set and ad left as it was; Meta now reviews each ad before it delivers",
		"ad set krakow stays paused: turn it on in Ads Manager, Arthur has no command for it",
	]);
	assert.deepEqual(posts(), [[campaign, { status: "ACTIVE" }]]);
	const statuses = async () => ((await read(`${campaign}/adsets`)).data as Record<string, unknown>[]).map((set) => set.status);
	assert.deepEqual(await statuses(), ["ACTIVE", "PAUSED"], "warsaw, krakow as they were");
	// Both ad sets and an ad paused: each kind is named, the ad sets first.
	for (const id of [warsaw, ids.ads.a2 ?? "", campaign]) await byHand(graph, id, { status: "PAUSED" });
	gate.approved = undefined;
	assert.match((await run("ads", "show", "spring")).out, /^ad sets warsaw, krakow stay paused: ads start does not turn them on; turn them on in Ads Manager, Arthur has no command for it\nad a2 stays paused: ads start does not turn it on\nkey: /m);
	assert.match((await run("ads", "start", "spring")).out, /\(ad sets warsaw, krakow stay paused, to be turned on in Ads Manager; ad a2 stays paused\)'/);
	assert.deepEqual((await run("ads", "start", "spring", "--decision", "SH-D2")).out.split("\n").slice(1), [
		"ad sets warsaw, krakow stay paused: turn them on in Ads Manager, Arthur has no command for it",
		"ad a2 stays paused: arthur meta ads resume spring <ad> starts one, on the owner's yes",
	]);
});

test("an ad added to a started campaign and never resumed stays paused at its next start", async (t) => {
	const { run, record, graph, posts, file } = await load(t);
	assert.equal((await run("ads", "add", "spring", "warsaw", "--name", "a3", "--text-file", file("new.txt", "New"), "--picture", file("new.jpg", JPEG), "--link", "https://acme.example/")).code, 0);
	await byHand(graph, record().ids.campaign ?? "", { status: "PAUSED" });
	graph.seen.length = 0;
	assert.equal((await run("ads", "start", "spring", "--decision", "SH-D1")).code, 0);
	assert.ok(!posts().some(([id]) => id === record().ids.ads.a3), "a3 is not turned on");
	assert.equal(posts().length, 1, "the campaign alone");
});

test("ads budget refuses what could pass the spend_cap Meta holds, set at creation, though capPerCampaign allows it", async (t) => {
	// The campaign was created with spend_cap 500 PLN; capPerCampaign is 600 now.
	const { run, key, record, graph, uses, posts } = await load(t, { graph: { spend: { warsaw: "100", krakow: "30" } } });
	const campaign = record().ids.campaign ?? "";
	await byHand(graph, campaign, { spend_cap: "50000" });
	graph.seen.length = 0;
	// 130 spent + (350 - 100) of warsaw + 12 * 10 of krakow = 500.
	assert.match(await key("budget", "spring", "warsaw", "350"), /\/warsaw 350 PLN /);
	assert.equal(await refusal(run("ads", "budget", "spring", "warsaw", "350.01", "--decision", "SH-D1")), "campaign shop/spring could then spend 500.01 PLN, 130 PLN spent already and 370.01 PLN more, over the 500 PLN Meta stops it at (spend_cap, set when the campaign was created; no command raises it)");
	assert.deepEqual([posts(), uses], [[], []]);
	// No spend_cap on Meta: capPerCampaign alone.
	await byHand(graph, campaign, { spend_cap: "0" });
	assert.match(await key("budget", "spring", "warsaw", "450"), /\/warsaw 450 PLN /);
});

// Flags of one `ads add`, `change` over them; an empty value drops the flag.
function addArgs(file: (name: string, content: string | Buffer) => string, change: Readonly<Record<string, string>> = {}) {
	const flags = { "--name": "a3", "--text-file": file("new.txt", "New\n"), "--picture": file("new.jpg", JPEG), "--link": "https://acme.example/mats", ...change };
	return ["ads", "add", "spring", "warsaw", ...Object.entries(flags).flat()];
}

test("ads add run again after an unanswered create takes up the paused ad Meta holds and makes no second one", async (t) => {
	const { run, graph, record, posts, file, read } = await load(t);
	const args = addArgs(file, { "--headline": "Mats", "--button": "SHOP_NOW" });
	graph.scripted.set("ad-create", "not-json");
	await refusal(run(...args));
	assert.equal(record().ids.ads.a3, undefined);
	graph.scripted.delete("ad-create");
	graph.seen.length = 0;
	// The file as an editor saved it again: the same text, spaces around it.
	file("new.txt", "  New");
	const again = await run(...args);
	const kept = record();
	assert.equal(again.out.split("\n")[0], `ad a3 of campaign shop/spring: an earlier run made it, paused in ad set warsaw, and it is in the record now (${kept.ids.ads.a3}); arthur meta ads resume spring a3 starts it, on the owner's yes`);
	assert.deepEqual(posts().map(([path]) => path), [`${ACCOUNT.id}/adimages`], "no second creative, no second ad");
	const held = (await read(`${kept.ids.campaign}/ads`)).data as { id: string; name: string; creative: { id: string } }[];
	assert.deepEqual(held.filter((ad) => ad.name === "a3").map((ad) => [ad.id, ad.creative.id]), [[kept.ids.ads.a3, kept.ids.creatives.a3]]);
	assert.equal(Object.keys(kept.ids.images).length, 2, "the brief's picture and the added one");
	assert.equal((await run("ads", "resume", "spring", "a3", "--decision", "SH-D1")).code, 0);
});

test("ads add refuses an ad of that name on Meta that is not paused or shows something else, in one line, making none", async (t) => {
	const { run, graph, record, posts, file, read } = await load(t);
	const args = addArgs(file);
	graph.scripted.set("ad-create", "not-json");
	await refusal(run(...args));
	graph.scripted.delete("ad-create");
	const held = (await read(`${record().ids.campaign}/ads`)).data as { id: string; name: string; creative: { id: string } }[];
	const left = held.find((ad) => ad.name === "a3") ?? assert.fail("the unanswered ad");
	const said = (what: string) => `Meta holds an ad a3 of campaign shop/spring that its record lacks, ${what}; delete in Ads Manager and run this again, or give the new one another name`;
	const refused = async (change: Readonly<Record<string, string>>, adSet = "warsaw") => {
		const words = addArgs(file, change);
		words[3] = adSet;
		graph.seen.length = 0;
		const line = await refusal(run(...words));
		assert.deepEqual(posts().map(([path]) => path), [`${ACCOUNT.id}/adimages`], line);
		return line;
	};
	assert.equal(await refused({ "--text-file": file("other.txt", "Other") }), said("with another text than this command gives"));
	assert.equal(await refused({ "--headline": "Mats" }), said("with another headline than this command gives"));
	assert.equal(await refused({ "--button": "SHOP_NOW" }), said("with another button than this command gives"));
	assert.equal(await refused({ "--link": "https://acme.example/" }), said("with another link than this command gives"));
	assert.equal(await refused({ "--picture": file("other.jpg", Buffer.concat([JPEG, Buffer.from([9])])) }), said("with another picture than this command gives"));
	assert.equal(await refused({}, "krakow"), said("with another ad set than this command gives"));
	await byHand(graph, left.creative.id, { url_tags: "utm_content=b" });
	assert.equal(await refused({ "--headline": "Mats" }), said("with another headline, url_tags than this command gives"));
	await byHand(graph, left.id, { status: "ACTIVE" });
	assert.equal(await refused({}), said("ACTIVE and not PAUSED"));
	assert.equal(record().ids.ads.a3, undefined);
});

test("of two ads add of one ad at once one makes it, the other sends nothing; a discard meanwhile is refused and the record stays (AR0885)", async (t) => {
	const { run, graph, posts, record, file } = await load(t, { start: false });
	const inUse = `campaign shop/spring is in use by another arthur (pid ${process.pid}): run this again once it is done`;
	const args = addArgs(file);
	const discarded: string[] = [];
	graph.scripted.set("creative-create", { after: async () => discarded.push(await refusal(run("ads", "discard", "spring"))) });
	const ended = await Promise.allSettled([run(...args), refusal(run(...args))]);
	assert.deepEqual(posts().map(([path]) => path), [`${ACCOUNT.id}/adimages`, `${ACCOUNT.id}/adcreatives`, `${ACCOUNT.id}/ads`], "one ad on Meta");
	assert.deepEqual(ended.map((each) => (each.status === "fulfilled" ? (typeof each.value === "string" ? each.value : each.value.code) : each.reason)), [0, inUse]);
	assert.deepEqual([discarded, graph.seen.filter(({ method }) => method === "DELETE")], [[inUse], []]);
	assert.deepEqual([record().state, Object.keys(record().ids.ads)], ["paused", ["a1", "a2", "a3"]]);
	// Once it is done the same add is refused for the name, and another ad goes in.
	assert.equal(await refusal(run(...args)), "campaign shop/spring has an ad a3 already: give the new one its own name");
	graph.scripted.delete("creative-create");
	assert.equal((await run(...addArgs(file, { "--name": "a4" }))).code, 0);
});

test("ads add refuses two ads of that name on Meta, and does not take up a recorded ad renamed to it", async (t) => {
	const { run, graph, record, posts, file, read } = await load(t);
	graph.scripted.set("ad-create", "not-json");
	await refusal(run(...addArgs(file)));
	await refusal(run(...addArgs(file, { "--name": "a5" })));
	graph.scripted.delete("ad-create");
	// The owner renames the second one in Ads Manager.
	const held = (await read(`${record().ids.campaign}/ads`)).data as { id: string; name: string }[];
	await byHand(graph, held.find((ad) => ad.name === "a5")?.id ?? "", { name: "a3" });
	graph.seen.length = 0;
	assert.equal(await refusal(run(...addArgs(file))), "Meta holds 2 ads a3 of campaign shop/spring that its record lacks; delete in Ads Manager and run this again, or give the new one another name");
	assert.deepEqual(posts().map(([path]) => path), [`${ACCOUNT.id}/adimages`]);
	// a1, which the record holds, is called a4 in Ads Manager: ads add a4 makes its own.
	await byHand(graph, record().ids.ads.a1 ?? "", { name: "a4" });
	graph.seen.length = 0;
	assert.equal((await run(...addArgs(file, { "--name": "a4" }))).code, 0);
	assert.deepEqual(posts().map(([path]) => path), [`${ACCOUNT.id}/adimages`, `${ACCOUNT.id}/adcreatives`, `${ACCOUNT.id}/ads`]);
	assert.notEqual(record().ids.ads.a4, record().ids.ads.a1);
});
