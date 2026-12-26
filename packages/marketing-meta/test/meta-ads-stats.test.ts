import assert from "node:assert/strict";
import fs, { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { dirname, join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { marketingMeta } from "../src/marketing-meta.ts";
import { ACCOUNT, ADS_TOKEN, type FakeInsight, fakeGraph, graphError, PAGE, PAGE_TOKEN, split, TOKEN } from "./fake-graph.ts";

// `arthur meta ads stats` on the fake host, against the fake Marketing API (spec/roadmap.md, entry 127): each ad's
// numbers per day and since its campaign's start in the account's time zone, reach since the start asked for, never
// summed, beside the sign-ups the project's own outcomes command counts. docs/commands/meta.md. The campaign is made
// by `ads create` first; no test reaches the real Meta API.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN, ARTHUR_MARKETING_META_ADS_TOKEN: ADS_TOKEN };
const PATH = "marketing/ads/spring.json";
const AD_SET = { places: { countries: ["PL"] }, age: [18, 65], placements: "auto" };
const AD = { text: "Spring sale", picture: "marketing/ads/a1.jpg", link: "https://acme.example/" };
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

const ZEROS = "spend 0 PLN, impressions 0, reach 0, frequency 0, link clicks 0, CTR 0%, cost per link click 0 PLN";
const NO_VIEWS = `${ZEROS}, results 0 (landing page views), cost per result 0 PLN`;
const NO_CLICKS = `${ZEROS}, results 0 (link clicks), cost per result 0 PLN`;

// One row of a1 as Meta answers it: numeric strings, the money in PLN, not grosze.
const row = (spend: string, impressions: string, reach: string, date?: string): FakeInsight => ({
	ad: "a1", date, spend, impressions, reach, frequency: "1.333333", inline_link_clicks: "31", inline_link_click_ctr: "2.583333", cost_per_inline_link_click: "0.398065",
	actions: [{ action_type: "link_click", value: "33" }, { action_type: "landing_page_view", value: "25" }],
	cost_per_action_type: [{ action_type: "link_click", value: "0.3739" }, { action_type: "landing_page_view", value: "0.4936" }],
});
// Reach since the start (900) is under the two days' sum (600 + 500): the same person counts once.
const A1 = [row("12.34", "1200", "900"), row("7", "700", "600", "2026-12-20"), row("5.34", "500", "500", "2026-12-21")];
const DAY_20 = "spend 7 PLN, impressions 700, reach 600, frequency 1.33, link clicks 31, CTR 2.58%, cost per link click 0.4 PLN, results 25 (landing page views), cost per result 0.49 PLN";
const DAY_21 = "spend 5.34 PLN, impressions 500, reach 500, frequency 1.33, link clicks 31, CTR 2.58%, cost per link click 0.4 PLN, results 25 (landing page views), cost per result 0.49 PLN";
const WHOLE = "spend 12.34 PLN, impressions 1200, reach 900, frequency 1.33, link clicks 31, CTR 2.58%, cost per link click 0.4 PLN, results 25 (landing page views), cost per result 0.49 PLN";

type Setup = { readonly graph?: Parameters<typeof fakeGraph>[1]; readonly brief?: typeof BRIEF | Record<string, unknown>; readonly script?: string; readonly command?: readonly string[]; readonly now?: string };

// The plugin on the fake host, the campaign of `brief` created on the fake Meta, the clock at `now`; `script` is the
// project's scripts/signups.cjs, which the piece's `outcomes` then runs.
async function load(t: TestContext, { graph: options = {}, brief = BRIEF, script, command = script === undefined ? undefined : ["node", "scripts/signups.cjs"], now = "2026-12-22T12:00:00Z" }: Setup = {}) {
	const graph = await fakeGraph(t, options);
	const checkout = realpathSync(temporaryFolder());
	mkdirSync(join(checkout, "marketing", "ads"), { recursive: true });
	mkdirSync(join(checkout, "scripts"));
	writeFileSync(join(checkout, "marketing", "ads", "a1.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
	writeFileSync(join(checkout, PATH), JSON.stringify(brief));
	const signups = (body: string) => writeFileSync(join(checkout, "scripts", "signups.cjs"), body);
	signups(script ?? "");
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN", adsTokenEnv: "ARTHUR_MARKETING_META_ADS_TOKEN" }], apiUrl: graph.url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	const ads = { account: ACCOUNT.id, capPerCampaign: 600, payor: "Acme sp. z o.o.", beneficiary: "Acme", ...(command === undefined ? {} : { outcomes: command }) };
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", path: checkout, pieces: marketingMeta.project({ page: PAGE.id, ads }) }]);
	fake.setNow(new Date(now));
	await fake.setup(plugin);
	const meta = fake.commands.find((each) => each.name === "meta");
	const run = async (...args: string[]) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await meta?.run({ args, project: "shop" });
			return { code, lines: logs, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	assert.equal((await run("ads", "create", PATH)).code, 0);
	graph.seen.length = 0;
	return { graph, run, signups, checkout, folder: fake.host.folder, record: join(fake.host.folder, "ads", "shop", "spring", "campaign.json") };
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

// The rows of a campaign's edge as the fake holds them, every field.
async function edge(url: string, path: string): Promise<Record<string, unknown>[]> {
	const answer: { data: Record<string, unknown>[] } = await (await fetch(`${url}/${path}`, { headers: { Authorization: `Bearer ${ADS_TOKEN}` } })).json();
	return answer.data;
}

function alive(pid: number): boolean {
	try {
		return process.kill(pid, 0);
	} catch {
		return false;
	}
}

test("ads stats prints each ad's days and its numbers since the start, reach asked for and never summed, an ad with no delivery all zeros", async (t) => {
	const { graph, run } = await load(t, { graph: { insights: A1 } });
	const { code, lines } = await run("ads", "stats", "spring");
	assert.equal(code, 0);
	assert.deepEqual(lines, [
		"campaign shop/spring: since 2026-12-20, through 2026-12-22 (Europe/Warsaw)",
		"ad a1: CAMPAIGN_PAUSED",
		`  since 2026-12-20: ${WHOLE}`,
		`  2026-12-20: ${DAY_20}`,
		`  2026-12-21: ${DAY_21}`,
		`  2026-12-22: ${NO_VIEWS}`,
		"ad a2: CAMPAIGN_PAUSED",
		`  since 2026-12-20: ${NO_CLICKS}`,
		`  2026-12-20: ${NO_CLICKS}`,
		`  2026-12-21: ${NO_CLICKS}`,
		`  2026-12-22: ${NO_CLICKS}`,
	]);
	assert.doesNotMatch(lines.join("\n"), /NaN|Infinity|sign-ups/, "no division by zero, and no outcomes command in the piece");
	const asked = graph.seen.filter(({ path }) => path.endsWith("/insights"));
	const request = {
		level: "ad",
		fields: "ad_id,ad_name,adset_id,spend,impressions,reach,frequency,inline_link_clicks,inline_link_click_ctr,cost_per_inline_link_click,actions,cost_per_action_type,optimization_goal",
		time_range: '{"since":"2026-12-20","until":"2026-12-22"}',
		use_unified_attribution_setting: "true",
		limit: "500",
	};
	assert.deepEqual(asked.map(({ query }) => query), [{ ...request, time_increment: "1" }, { ...request, time_increment: "all_days" }]);
	assert.deepEqual(graph.seen.map(({ method }) => method).filter((method) => method !== "GET"), [], "stats only reads");
	for (const { path, auth } of graph.seen) assert.equal(auth, `Bearer ${ADS_TOKEN}`, path);
});

test("the results are the goal's: link clicks, reach with its cost per 1000, unknown for a goal Arthur never set; money spent with no result has no cost", async (t) => {
	const clicked: FakeInsight = { ad: "a2", spend: "9", impressions: "900", reach: "800", frequency: "1.125", inline_link_clicks: "4", inline_link_click_ctr: "0.444444", cost_per_inline_link_click: "2.25", actions: [{ action_type: "link_click", value: "5" }], cost_per_action_type: [{ action_type: "link_click", value: "1.8" }] };
	// Money spent, nothing clicked: Meta leaves actions and both costs out.
	const ignored: FakeInsight = { ad: "a1", spend: "3.5", impressions: "300", reach: "250", frequency: "1.2", inline_link_clicks: "0", inline_link_click_ctr: "0" };
	const { graph, run } = await load(t, { graph: { insights: [clicked, ignored], effective: { a1: "DISAPPROVED", a2: "PENDING_REVIEW" } } });
	const { out } = await run("ads", "stats");
	assert.match(out, /^ad a1: DISAPPROVED\n {2}since 2026-12-20: spend 3\.5 PLN, impressions 300, reach 250, frequency 1\.2, link clicks 0, CTR 0%, cost per link click none, results 0 \(landing page views\), cost per result none$/m);
	assert.match(out, /^ad a2: PENDING_REVIEW\n {2}since 2026-12-20: spend 9 PLN, impressions 900, reach 800, frequency 1\.13, link clicks 4, CTR 0\.44%, cost per link click 2\.25 PLN, results 5 \(link clicks\), cost per result 1\.8 PLN$/m);
	const sets = await edge(graph.url, `${graph.seen.find(({ path }) => path.endsWith("/adsets"))?.path.split("/").at(-2)}/adsets`);
	const goals = (first: string, second: string) => graph.scripted.set("campaign-adsets-stats", { status: 200, body: { data: [first, second].map((goal, index) => ({ optimization_goal: goal, start_time: "2026-12-20T01:00:00+0100", id: sets[index]?.id })) } });
	goals("REACH", "IMPRESSIONS");
	const changed = (await run("ads", "stats")).out;
	assert.match(changed, /^ad a1: DISAPPROVED\n {2}since 2026-12-20: .*cost per link click none, results 250 \(reach\), cost per 1000 reached 14 PLN$/m);
	assert.match(changed, /^ad a2: PENDING_REVIEW\n {2}since 2026-12-20: .*cost per link click 2\.25 PLN, results unknown for the goal IMPRESSIONS$/m);
	// A reach ad set with no delivery: zeros, not a division by zero.
	assert.match(changed, /^ {2}2026-12-22: .*results 0 \(reach\), cost per 1000 reached 0 PLN$/m);
});

test("--days shows the last days alone, 7 without it, the numbers since the start and the sign-ups unchanged; 1 to 90, else the usage", async (t) => {
	const { graph, run } = await load(t, { graph: { insights: A1 }, now: "2026-12-30T12:00:00Z", script: 'console.log(JSON.stringify({ a1: process.argv.indexOf("2026-12-20") }))' });
	const days = (out: readonly string[]) => out.slice(out.indexOf("ad a1: CAMPAIGN_PAUSED") + 2, out.indexOf("ad a2: CAMPAIGN_PAUSED")).map((line) => line.trim().slice(0, 10));
	const range = () => graph.seen.filter(({ path }) => path.endsWith("/insights")).map(({ query }) => /"since":"([^"]+)"/.exec(query.time_range ?? "")?.[1]);
	assert.deepEqual(days((await run("ads", "stats", "spring")).lines), ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30"]);
	assert.deepEqual(range(), ["2026-12-24", "2026-12-20"], "the days asked from their first, the whole from the start");
	graph.seen.length = 0;
	const one = (await run("ads", "stats", "spring", "--days", "1")).lines;
	assert.deepEqual(days(one), ["2026-12-30"]);
	assert.equal(one.find((line) => line.startsWith("  since")), `  since 2026-12-20: ${WHOLE}, sign-ups 3`, "--since 2026-12-20 went to the command, whatever --days");
	assert.equal(days((await run("ads", "stats", "--days", "90")).lines).length, 11, "no day before the start");
	graph.seen.length = 0;
	for (const wrong of [["--days", "0"], ["--days", "91"], ["--days", "1.5"], ["--days", "week"], ["--days"], ["--network", "facebook"], ["spring", "other"]]) {
		const { code, err } = await run("ads", "stats", ...wrong);
		assert.equal(code, 2, wrong.join(" "));
		assert.match(err, /ads stats \[<campaign>\] \[--days <n>\]/);
	}
	assert.equal((await run("ads", "status", "--days", "1")).code, 2, "--days is stats' alone");
	assert.deepEqual(graph.seen, []);
});

test("days are the account's time zone's: today, the start and the range cross midnight with it", async (t) => {
	const zone = (timezone_name: string) => ({ account: { ...ACCOUNT, timezone_name } });
	const rows = async (timezone_name: string, now: string) => (await (await load(t, { graph: zone(timezone_name), now })).run("ads", "stats", "spring")).lines;
	// 23:30 UTC is already the next day in Warsaw.
	assert.equal((await rows("Europe/Warsaw", "2026-12-21T23:30:00Z"))[0], "campaign shop/spring: since 2026-12-20, through 2026-12-22 (Europe/Warsaw)");
	// The ad sets start at 00:00 UTC on the 20th, still the 19th in Los Angeles; 05:00 UTC on the 22nd is the 21st there.
	const west = await rows("America/Los_Angeles", "2026-12-22T05:00:00Z");
	assert.equal(west[0], "campaign shop/spring: since 2026-12-19, through 2026-12-21 (America/Los_Angeles)");
	assert.deepEqual(west.slice(3, 6).map((line) => line.trim().slice(0, 10)), ["2026-12-19", "2026-12-20", "2026-12-21"]);
	// A campaign yet to start is asked of today alone, never of a range ending before it begins.
	const early = await rows("Europe/Warsaw", "2026-12-01T12:00:00Z");
	assert.equal(early[0], "campaign shop/spring: since 2026-12-01, through 2026-12-01 (Europe/Warsaw)");
	assert.equal(early[3], `  2026-12-01: ${NO_VIEWS}`);
});

test("a time zone echoing a token, which Node refuses by name, is refused with [token] in it (AR0870)", async (t) => {
	const { run } = await load(t, { graph: { account: { ...ACCOUNT, timezone_name: `Nowhere/${split(ADS_TOKEN)}` } } });
	assert.match(await refusal(run("ads", "stats", "spring")), /Nowhere\/\[token\]$/);
});

test("the outcomes command runs in the checkout with PATH and HOME alone and --since --until; its counts go beside each ad by utm_content, others named", async (t) => {
	process.env.ARTHUR_TEST_SECRET = "not-for-the-outcomes-command";
	t.after(() => delete process.env.ARTHUR_TEST_SECRET);
	const script = `const fs = require("node:fs");
fs.writeFileSync("ran.json", JSON.stringify({ argv: process.argv.slice(2), env: Object.keys(process.env).sort(), cwd: process.cwd() }));
console.log(JSON.stringify({ a1: 3, "old-ad": 2, unused: 0 }));`;
	const { graph, run, checkout } = await load(t, { graph: { insights: A1 }, script });
	const { code, lines } = await run("ads", "stats", "spring");
	assert.equal(code, 0);
	assert.deepEqual(JSON.parse(readFileSync(join(checkout, "ran.json"), "utf8")), { argv: ["--since", "2026-12-20", "--until", "2026-12-22"], env: ["HOME", "PATH"], cwd: checkout });
	assert.equal(lines[2], `  since 2026-12-20: ${WHOLE}, sign-ups 3`);
	assert.equal(lines[7], `  since 2026-12-20: ${NO_CLICKS}, sign-ups 0`);
	assert.equal(lines.at(-1), 'sign-ups under a utm_content no ad has, each written by visitors in a link: "old-ad" 2');
	assert.equal(lines.filter((line) => line.includes("sign-ups")).length, 3, "the days carry none");
	// The record's name is what Arthur set as utm_content, whatever the ad is called on Meta now; an ad the record lacks keeps Meta's.
	const campaign = graph.seen.find(({ path }) => path.endsWith("/ads"))?.path.split("/").at(-2);
	const listed = await edge(graph.url, `${campaign}/ads`);
	graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: [{ ...listed[0], name: "Renamed in Ads Manager", effective_status: "ACTIVE" }, { ...listed[1], id: "120210000000099", name: "old-ad", effective_status: "ACTIVE" }] } });
	const renamed = (await run("ads", "stats", "spring")).lines;
	assert.deepEqual(renamed.filter((line) => line.startsWith("ad ")), ["ad a1: ACTIVE", "ad old-ad: ACTIVE"]);
	assert.equal(renamed.filter((line) => line.endsWith(", sign-ups 2")).length, 1);
	assert.doesNotMatch(renamed.join("\n"), /no ad has/);
});

test("an ad named like a property of every object counts no sign-ups it was not given", async (t) => {
	const { run, record } = await load(t, { script: "console.log('{}')" });
	writeFileSync(record, readFileSync(record, "utf8").replace(/"ads": \{\s*"a1"/, '"ads": { "constructor"'));
	assert.match((await run("ads", "stats", "spring")).out, /^ad constructor: CAMPAIGN_PAUSED\n {2}since 2026-12-20: .*cost per result 0 PLN, sign-ups 0$/m);
});

const BY_HAND = "for the command's output, run the piece's outcomes command by hand in the project's checkout with --since 2026-12-20 --until 2026-12-22";
// A made-up database URL with its password, as a failing script could print it.
const URL_WITH_PASSWORD = "postgres://acme:hunter2@db.example/shop";

test("an outcomes command that fails or prints anything but one object of whole numbers leaves the sign-ups unavailable with why, never a guess, and none of its output", async (t) => {
	const { run, signups } = await load(t, { graph: { insights: A1 }, script: "" });
	const notCounts = "not one JSON object of whole numbers";
	const out = `console.log(${JSON.stringify(URL_WITH_PASSWORD)});`;
	const err = `console.error(${JSON.stringify(URL_WITH_PASSWORD)});`;
	const rows: [string, string][] = [
		[`${err} console.log("{\\"a1\\": 1}"); process.exitCode = 3`, "exit code 3"],
		[`${out} process.exitCode = 1`, "exit code 1"],
		["process.exit(1)", "exit code 1"],
		[`${err} process.kill(process.pid, "SIGTERM")`, "SIGTERM"],
		[`${out} console.log("{}")`, notCounts],
		[err, notCounts],
		[`process.stdout.write("x".repeat(2 * 1024 * 1024)); ${err}`, "ERR_CHILD_PROCESS_STDIO_MAXBUFFER"],
		['console.log(JSON.stringify({ a1: -1 }))', notCounts],
		['console.log(JSON.stringify({ a1: 1.5 }))', notCounts],
		['console.log(JSON.stringify({ a1: "3" }))', notCounts],
		['console.log(JSON.stringify({ a1: 3, a2: null }))', notCounts],
		["console.log('[1]')", notCounts],
		["console.log('null')", notCounts],
		["console.log('5')", notCounts],
	];
	for (const [script, why] of rows) {
		signups(script);
		const { code, lines, out: printed, err: errors } = await run("ads", "stats", "spring");
		assert.equal(code, 0, script);
		assert.equal(lines[1], `sign-ups unavailable: ${why}; ${BY_HAND}`, script);
		assert.equal(lines[3], `  since 2026-12-20: ${WHOLE}`, "Meta's numbers still print, with no count");
		assert.doesNotMatch(lines.slice(2).join("\n"), /sign-ups/);
		assert.doesNotMatch(`${printed}\n${errors}`, /hunter2|postgres/, script);
	}
});

test("an outcomes command that is not there, or may not be run, says so in one line", async (t) => {
	const why = async (command: string) => (await (await load(t, { command: [command] })).run("ads", "stats", "spring")).lines[1];
	assert.equal(await why("no-such-signups-command"), `sign-ups unavailable: no-such-signups-command not found; ${BY_HAND}`);
	// Written without the permission to run it.
	assert.equal(await why("scripts/signups.cjs"), `sign-ups unavailable: EACCES; ${BY_HAND}`);
});

// The 60 s limit's own timer is held back for the test to fire; every other timer runs as asked.
function heldLimit(t: TestContext): () => void {
	const real = globalThis.setTimeout;
	let held: (() => void) | undefined;
	t.mock.method(globalThis, "setTimeout", ((run: () => void, ms?: number) => {
		if (ms !== 60_000) return real(run, ms);
		held = run;
		return real(() => {}, 0);
	}) as typeof setTimeout);
	return () => held?.();
}

test("at 60 s the outcomes command and everything it started is ended, wherever it went, and none of its output is printed", async (t) => {
	const fire = heldLimit(t);
	const start = `const { spawn } = require("node:child_process"); const fs = require("node:fs");
const idle = (options) => { const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], options); child.unref(); return child.pid; };
console.error(${JSON.stringify(URL_WITH_PASSWORD)});`;
	// Still running: a child beside it, one in a session of its own, one given an empty environment.
	const hang = `${start} fs.writeFileSync("pids", [process.pid, idle({ stdio: "ignore" }), idle({ stdio: "ignore", detached: true }), idle({ stdio: "ignore", detached: true, env: {} })].join(" ")); setInterval(() => {}, 1000)`;
	// It answers and exits, leaving a process in a session of its own that holds its output open.
	const left = `${start} fs.writeFileSync("pids", [process.pid, idle({ stdio: "inherit", detached: true })].join(" ")); console.log('{"a1": 1}')`;
	// The command itself given an environment of its own, and its child.
	const bare = `${start} fs.writeFileSync("pids", [process.pid, idle({ stdio: "ignore", detached: true })].join(" ")); setInterval(() => {}, 1000)`;
	const itself = ["env", "-i", process.execPath, "scripts/signups.cjs"];
	for (const [script, count, command] of [[hang, 4], [left, 2], [bare, 2, itself]] as const) {
		const { run, checkout } = await load(t, { script, ...(command === undefined ? {} : { command }) });
		const file = join(checkout, "pids");
		const running = run("ads", "stats", "spring");
		const pids = await until("the command's pids", () => existsSync(file) && readFileSync(file, "utf8").split(" ").length === count && readFileSync(file, "utf8").split(" ").map(Number));
		if (script === left) await until("the command's own exit", () => !alive(pids[0] ?? 0));
		fire();
		const { lines, out, err } = await running;
		assert.equal(lines[1], `sign-ups unavailable: no answer in 60 s; ${BY_HAND}`);
		assert.doesNotMatch(`${out}\n${err}`, /hunter2/);
		await until(`every process gone of ${pids.join(" ")}`, () => pids.every((pid) => !alive(pid)));
	}
});

test("a process neither found nor ended does not hold the answer past 60 s", async (t) => {
	const fire = heldLimit(t);
	// It exits, leaving one with an environment of its own, in a session of its own, holding its output open.
	const script = `const child = require("node:child_process").spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "inherit", detached: true, env: {} });
child.unref(); require("node:fs").writeFileSync("pids", process.pid + " " + child.pid)`;
	const { run, checkout } = await load(t, { script });
	const file = join(checkout, "pids");
	const running = run("ads", "stats", "spring");
	const [command = 0, escaped = 0] = await until("the command's pids", () => existsSync(file) && readFileSync(file, "utf8").split(" ").length === 2 && readFileSync(file, "utf8").split(" ").map(Number));
	t.after(() => alive(escaped) && process.kill(escaped, "SIGKILL"));
	await until("the command's own exit", () => !alive(command));
	fire();
	assert.equal((await running).lines[1], `sign-ups unavailable: no answer in 60 s; ${BY_HAND}`);
});

test("where there is no /proc, as on macOS, the command itself is still ended at 60 s", async (t) => {
	const fire = heldLimit(t);
	const { run, checkout } = await load(t, { script: 'require("node:fs").writeFileSync("pids", String(process.pid)); setInterval(() => {}, 1000)' });
	const file = join(checkout, "pids");
	const running = run("ads", "stats", "spring");
	const command = await until("the command's pid", () => existsSync(file) && Number(readFileSync(file, "utf8")));
	t.after(() => alive(command) && process.kill(command, "SIGKILL"));
	const exists = fs.existsSync;
	const hidden = t.mock.method(fs, "existsSync", (path: string) => path !== "/proc" && exists(path));
	syncBuiltinESMExports();
	try {
		fire();
		await until("the command gone", () => !alive(command));
		assert.equal((await running).lines[1], `sign-ups unavailable: no answer in 60 s; ${BY_HAND}`);
	} finally {
		hidden.mock.restore();
		syncBuiltinESMExports();
	}
});

test("the pid of a command already gone is not signalled: another process may have taken it by then", async (t) => {
	const fire = heldLimit(t);
	// It leaves a process holding its output, then exits, or is ended by a signal.
	for (const end of ["", 'process.kill(process.pid, "SIGKILL");']) {
		const script = `const child = require("node:child_process").spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "inherit", detached: true });
child.unref(); require("node:fs").writeFileSync("pids", process.pid + " " + child.pid); ${end}`;
		const { run, checkout } = await load(t, { script });
		const file = join(checkout, "pids");
		const running = run("ads", "stats", "spring");
		const [command = 0, holder = 0] = await until("the command's pids", () => existsSync(file) && readFileSync(file, "utf8").split(" ").length === 2 && readFileSync(file, "utf8").split(" ").map(Number));
		await until("the command's own exit", () => !alive(command));
		// /proc as it would list it, the pid taken again.
		const list = fs.readdirSync;
		const taken = t.mock.method(fs, "readdirSync", ((path: string, options?: undefined) => (path === "/proc" ? [...list(path), String(command)] : list(path, options))) as typeof fs.readdirSync);
		const signalled: number[] = [];
		const kill = process.kill.bind(process);
		const spy = t.mock.method(process, "kill", (pid: number, signal?: string | number) => {
			signalled.push(pid);
			return kill(pid, signal);
		});
		syncBuiltinESMExports();
		try {
			fire();
			await running;
		} finally {
			taken.mock.restore();
			spy.mock.restore();
			syncBuiltinESMExports();
		}
		assert.ok(signalled.includes(holder), "what it left is ended");
		assert.ok(!signalled.includes(command), `the pid ${command} was signalled`);
	}
});

test("a utm_content no ad has is printed on a line saying visitors wrote it: quoted, without control characters or newlines, cut at 100 characters, 20 at most with the rest counted", async (t) => {
	const { run, signups } = await load(t, { script: "" });
	const others = async (counts: Record<string, number>) => {
		signups(`console.log(${JSON.stringify(JSON.stringify(counts))})`);
		return (await run("ads", "stats", "spring")).lines.filter((line) => line.includes("no ad has"));
	};
	const line = (said: string) => `sign-ups under a utm_content no ad has, each written by visitors in a link: ${said}`;
	assert.deepEqual(await others({ a1: 1, "bad\u001b[31m\r\nad a9: ACTIVE\u009b\u2028\u2029\u202e": 2, 'q" 5, "a1': 1 }), [line('"bad[31mad a9: ACTIVE" 2, "q\\" 5, \\"a1" 1')]);
	assert.deepEqual(await others({ ["x".repeat(100)]: 1 }), [line(`"${"x".repeat(100)}" 1`)]);
	// A character of two code units is one character, never half of it.
	assert.deepEqual(await others({ [`${"x".repeat(99)}😀y`]: 1 }), [line(`"${"x".repeat(99)}😀…" 1`)]);
	const many = (length: number) => Object.fromEntries(Array.from({ length }, (_, at) => [`v${at}`, at + 1]));
	const shown = (length: number) => Array.from({ length: 20 }, (_, at) => `"v${length - 1 - at}" ${length - at}`).join(", ");
	assert.deepEqual(await others(many(20)), [line(shown(20))]);
	assert.deepEqual(await others(many(21)), [line(`${shown(21)}, and 1 more`)]);
	assert.deepEqual(await others(many(23)), [line(`${shown(23)}, and 3 more`)]);
	assert.deepEqual(await others({ old: 0 }), []);
});

test("ads stats of no campaign says so without asking Meta; a name it cannot read is refused", async (t) => {
	const { graph, run, record } = await load(t);
	const kept = readFileSync(record, "utf8");
	assert.equal(await refusal(run("ads", "stats", "summer")), "project shop has no campaign summer; arthur meta ads create <brief> makes one, arthur meta ads status lists them");
	assert.equal(await refusal(run("ads", "stats", "Nope")), "Nope is not a campaign name; arthur meta ads status lists them");
	writeFileSync(record, kept.replace('"state": "paused"', '"state": "creating"'));
	const creating = `campaign shop/spring is not finished creating: run arthur meta ads create ${PATH} again, or discard it`;
	assert.equal(await refusal(run("ads", "stats", "spring")), creating);
	assert.deepEqual((await run("ads", "stats")).lines, [creating]);
	writeFileSync(record, "{");
	const broken = `campaign shop/spring has a broken record: ${record} is not what arthur meta wrote; fix or remove it`;
	assert.equal(await refusal(run("ads", "stats", "spring")), broken);
	assert.deepEqual((await run("ads", "stats")).lines, [broken]);
	rmSync(dirname(record), { recursive: true });
	assert.deepEqual((await run("ads", "stats")).lines, ["campaigns: none"]);
	assert.deepEqual(graph.seen, []);
});

test("without a name every campaign is shown, a broken or unfinished one named and the others not hidden; one with no ads on Meta says so", async (t) => {
	const { graph, run, record, folder } = await load(t, { graph: { insights: A1 } });
	const beside = (name: string, content: string) => {
		mkdirSync(join(folder, "ads", "shop", name));
		writeFileSync(join(folder, "ads", "shop", name, "campaign.json"), content);
	};
	// A second record of the same campaign, a broken one, one still creating, and a folder with no record.
	beside("autumn", readFileSync(record, "utf8"));
	beside("broken", "{");
	beside("half", readFileSync(record, "utf8").replace('"state": "paused"', '"state": "creating"'));
	mkdirSync(join(folder, "ads", "shop", "empty"));
	const { code, lines } = await run("ads", "stats", "--days", "1");
	assert.equal(code, 0);
	assert.match(lines[0] ?? "", /^campaign shop\/broken has a broken record/);
	assert.match(lines[1] ?? "", /^campaign shop\/half is not finished creating/);
	assert.deepEqual(lines.filter((line, at) => at > 1 && line.startsWith("campaign ")), ["autumn", "spring"].map((name) => `campaign shop/${name}: since 2026-12-20, through 2026-12-22 (Europe/Warsaw)`));
	assert.equal(graph.seen.filter(({ path }) => path === `/v27.0/${ACCOUNT.id}`).length, 1, "the account is read once");
	graph.scripted.set("campaign-ads-stats", { status: 200, body: { data: [] } });
	graph.seen.length = 0;
	assert.equal((await run("ads", "stats", "spring")).out, "campaign shop/spring: no ads on Meta");
	assert.equal(graph.seen.filter(({ path }) => path.endsWith("/insights")).length, 0);
});

test("insights pages are asked by their cursor on the configured server, never at paging.next; Meta's refusal is one line", async (t) => {
	const { graph, run } = await load(t, { graph: { insights: A1 } });
	const before = (await run("ads", "stats", "spring")).lines;
	const campaign = graph.seen.find(({ path }) => path.endsWith("/insights"))?.path.split("/").at(-2);
	const ads = await edge(graph.url, `${campaign}/ads`);
	const [first, second] = [A1[1], A1[2]].map((held) => ({ ...held, ad_id: ads[0]?.id, date_start: held?.date, date_stop: held?.date }));
	const next = `${graph.url}/${campaign}/insights?access_token=${ADS_TOKEN}`;
	graph.scripted.set("campaign-insights-daily", { pages: ({ after }) => (after === undefined ? { data: [first], paging: { cursors: { before: "c0", after: "c0" }, next } } : { data: [second], paging: { cursors: { before: "c1", after: "c1" } } }) });
	graph.seen.length = 0;
	const paged = await run("ads", "stats", "spring");
	assert.deepEqual(paged.lines, before);
	assert.deepEqual(graph.seen.filter(({ query }) => query.time_increment === "1").map(({ query }) => [query.after, query.level]), [[undefined, "ad"], ["c0", "ad"]]);
	graph.scripted.set("campaign-insights-daily", graphError(400, 80004, "There have been too many calls"));
	assert.match(await refusal(run("ads", "stats", "spring")), /rate limited \(error 80004\) for the stats of shop\/spring/);
});
