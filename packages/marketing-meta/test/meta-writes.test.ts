import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { marketingMeta } from "../src/marketing-meta.ts";
import type { Draft } from "../src/drafts.ts";
import { fakeGraph, graphError, MEDIA, PAGE, PHOTO, SCHEDULED, type Scripted, split, TOKEN } from "./fake-graph.ts";

// `arthur meta publish|schedule|unschedule|delete` on the fake host, against the fake Graph API (spec/roadmap.md,
// entry 123): each write goes out only on the owner's recorded `outside` decision, asked of `decision.owner` with the
// draft's exact key; without `--decision` nothing is sent and the exact ask line prints. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const IG = PAGE.instagram?.id ?? "";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);
const PROJECTS = [{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id, instagram: IG }) }];
// The fake's permalink of the published Instagram post.
const LINK = `https://www.instagram.com/p/C${MEDIA.slice(-6)}/`;

// The plugin on a fake host whose clock stands at 2026-12-14T12:00:00Z; `gate.why` is what the fake `decision.owner`
// answers, `uses` what it was asked, `key(n)` the draft's key hash from draft show.
async function load(t: TestContext, url: string, timeZone = "UTC") {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV, timeZone, now: new Date("2026-12-14T12:00:00Z") });
	fake.provide("projects", () => PROJECTS);
	// `approved` set plays decision-use.ts's key match: only the exact key the owner saw passes (AR0785).
	const gate = { why: "", approved: undefined as string | undefined };
	const uses: unknown[] = [];
	fake.provide("decision.owner", (use: { readonly id: string; readonly what: string }) => {
		uses.push(use);
		if (gate.approved !== undefined && use.what !== gate.approved) return `${use.id} lets through ${gate.approved}, not ${use.what}: the draft, time or post changed since his yes; ask the owner again with --what '${use.what}'`;
		return gate.why;
	});
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	const fixtures = temporaryFolder();
	let wrote = 0;
	const run = async (...args: string[]) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command?.run({ args, project: "shop" });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	return {
		run,
		gate,
		uses,
		folder: fake.host.folder,
		setNow: fake.setNow,
		file(bytes: string | Buffer): string {
			const path = join(fixtures, `fixture-${++wrote}`);
			writeFileSync(path, bytes);
			return path;
		},
		async key(n: string): Promise<string> {
			return /key: ([0-9a-f]{12})/.exec((await run("draft", "show", n)).out)?.[1] ?? "";
		},
		state: (n: string) => (JSON.parse(readFileSync(join(fake.host.folder, "drafts", "shop", n, "draft.json"), "utf8")) as Draft).states.facebook,
	};
}

// A refusal: one line, never a token.
async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	assert.ok(!error.message.includes(TOKEN), `the token appears in: ${error.message}`);
	return error.message;
}

test("a Facebook post id echoing a token is printed and kept as [token] (AR0870)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Plain words"));
	graph.scripted.set("feed", { status: 200, body: { id: `${PAGE.id}_${split(TOKEN)}` } });
	const link = `https://www.facebook.com/${PAGE.id}_[token]`;
	assert.deepEqual(await run("publish", "1", "--decision", "SH-D1"), { code: 0, out: `facebook: published ${PAGE.id}_[token] ${link}`, err: "" });
	assert.deepEqual(state("1"), { state: "published", id: `${PAGE.id}_[token]`, link });
});

test("without --decision nothing is sent and the exact ask line prints; with one, publish posts the picture as source with the message and records published", async (t) => {
	const graph = await fakeGraph(t);
	const { run, gate, uses, file, key } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook,instagram", "--text-file", file("Winter sale\n#all"), "--picture", file(JPEG));
	const hash = await key("1");
	graph.seen.length = 0;
	const bare = await run("publish", "1");
	assert.deepEqual(
		[bare.code, bare.out.split("\n")[1]],
		[1, `arthur decision ask --kind outside --what 'meta publish shop/1 ${hash}' --question '<what he decides>' --option '<the approval>' --project shop`],
		"the exact line to ask the owner",
	);
	assert.deepEqual([graph.seen, uses], [[], []], "nothing sent, no decision asked");
	const sent = await run("publish", "1", "--decision", "SH-D12");
	assert.deepEqual(uses, [{ id: "SH-D12", what: `meta publish shop/1 ${hash}`, kind: "outside", use: "meta publish shop/1", project: "shop" }]);
	assert.deepEqual(sent, { code: 0, out: `facebook: published ${PAGE.id}_1063068124 https://www.facebook.com/${PAGE.id}_1063068124\ninstagram: published ${MEDIA} ${LINK}`, err: "" });
	const [posted] = graph.seen;
	// multipart/form-data normalizes a value's newlines to CRLF on the wire; Facebook renders them as line breaks.
	assert.deepEqual([posted?.method, posted?.path, posted?.fields, posted?.files], ["POST", `/v27.0/${PAGE.id}/photos`, { message: "Winter sale\r\n#all" }, { source: JPEG }], "the picture travels as source, the text as message");
	assert.match((await run("draft", "show", "1")).out, new RegExp(`facebook: published ${PAGE.id}_1063068124 https://www\\.facebook\\.com/${PAGE.id}_1063068124`));
	// The owner's yes fits this draft alone: decision.owner's refusal is the command's, and nothing is sent on it.
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Another"));
	graph.seen.length = 0;
	gate.why = "SH-D12 was used already (meta publish shop/1); ask the owner again";
	assert.equal(await refusal(run("publish", "2", "--decision", "SH-D12")), gate.why);
	assert.deepEqual(graph.seen, [], "a refused decision sends nothing");
	gate.why = "";
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D13")), `draft shop/1 is published on facebook (${PAGE.id}_1063068124) and instagram (${MEDIA}): delete it, or make a new draft`);
});

test("a text-only draft goes to the feed; an Instagram draft without a picture, a missing draft and a bad number are refused before anything is asked", async (t) => {
	const graph = await fakeGraph(t);
	const { run, uses, file } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Plain words"));
	await run("draft", "new", "--networks", "instagram", "--text-file", file("For later"));
	graph.seen.length = 0;
	const sent = await run("publish", "1", "--decision", "SH-D1");
	assert.deepEqual(sent, { code: 0, out: `facebook: published ${PAGE.id}_1075688055816001 https://www.facebook.com/${PAGE.id}_1075688055816001`, err: "" });
	const [posted] = graph.seen;
	assert.deepEqual([posted?.method, posted?.path, posted?.fields, posted?.files], ["POST", `/v27.0/${PAGE.id}/feed`, { message: "Plain words" }, {}]);
	graph.seen.length = 0;
	uses.length = 0;
	assert.equal(await refusal(run("publish", "2", "--decision", "SH-D2")), "draft shop/2 has no picture, which an Instagram post needs: arthur meta draft edit 2 --picture <jpeg>");
	assert.equal(await refusal(run("publish", "9", "--decision", "SH-D2")), "draft shop/9 does not exist; arthur meta drafts lists them");
	assert.equal(await refusal(run("publish", "x", "--decision", "SH-D2")), "x is not a draft number; arthur meta drafts lists them");
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
});

// AR0789: the owner's yes covers the alt text (it is in the key's hash), and Meta gets it in the field its docs name.
test("a draft's alt text travels as alt_text_custom with the photo, on publish and on schedule; a draft without one sends none", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Scarves"), "--picture", file(JPEG), "--alt", "A red scarf on snow");
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Hats"), "--picture", file(JPEG), "--alt", "A straw hat");
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Socks"), "--picture", file(JPEG));
	graph.seen.length = 0;
	assert.equal((await run("publish", "1", "--decision", "SH-D1")).code, 0);
	assert.equal((await run("schedule", "2", "--at", "2026-12-20T18:00", "--decision", "SH-D2")).code, 0);
	assert.equal((await run("publish", "3", "--decision", "SH-D3")).code, 0);
	const [one, two, three] = graph.seen;
	assert.deepEqual([one?.path, one?.fields, one?.files], [`/v27.0/${PAGE.id}/photos`, { message: "Scarves", alt_text_custom: "A red scarf on snow" }, { source: JPEG }], "publish sends the alt text beside the photo");
	assert.deepEqual(two?.fields, { message: "Hats", alt_text_custom: "A straw hat", published: "false", scheduled_publish_time: String(Date.parse("2026-12-20T18:00:00Z") / 1000) }, "schedule sends it too");
	assert.deepEqual([three?.path, three?.fields], [`/v27.0/${PAGE.id}/photos`, { message: "Socks" }], "a draft without --alt sends none");
	// A hand-edited draft.json with an alt text but no kept picture goes to the feed, and the alt travels nowhere:
	// alt_text_custom belongs to the photo alone.
	mkdirSync(join(folder, "drafts", "shop", "9"), { recursive: true });
	writeFileSync(join(folder, "drafts", "shop", "9", "draft.json"), JSON.stringify({ text: "Gloves", alt: "stray", networks: ["facebook"], states: { facebook: { state: "draft" } } }));
	graph.seen.length = 0;
	assert.equal((await run("publish", "9", "--decision", "SH-D4")).code, 0);
	const [four] = graph.seen;
	assert.deepEqual([four?.path, four?.fields], [`/v27.0/${PAGE.id}/feed`, { message: "Gloves" }], "no photo, no alt_text_custom");
});

test("a post Meta refuses (100, 324, 368) is recorded failed with Meta's line; one Meta never answered is recorded unknown and never retried on its own", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Hopeful"), "--picture", file(JPEG));
	for (const [code, line] of [[100, "Invalid parameter"], [324, "Missing or invalid image file"], [368, "The action attempted has been deemed abusive or is otherwise disallowed"]] as const) {
		graph.scripted.set("photos", graphError(400, code, line, undefined, undefined, {}));
		const said = await refusal(run("publish", "1", "--decision", "SH-D1"));
		assert.equal(said, `instance (unnamed): error ${code} for the photo post of shop/1: ${line}; facebook recorded failed on draft shop/1: it goes out again only on a new yes`);
		assert.deepEqual(state("1"), { state: "failed", line: `instance (unnamed): error ${code} for the photo post of shop/1: ${line}` }, String(code));
	}
	// A removed permission on a write says write, not read, and names the one every write needs.
	graph.scripted.set("photos", graphError(403, 200, "Permissions error"));
	assert.equal(
		await refusal(run("publish", "1", "--decision", "SH-D2")),
		"instance (unnamed): may not write the photo post of shop/1 (error 200): Permissions error; the token lacks pages_manage_posts: grant it in Graph API Explorer, then renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md; facebook recorded failed on draft shop/1: it goes out again only on a new yes",
	);
	// A redirect, an unreachable server and an answer that is not JSON all leave Meta's verdict unknown.
	graph.scripted.set("photos", { redirect: "https://third.example/" });
	const bounced = await refusal(run("publish", "1", "--decision", "SH-D3"));
	assert.match(bounced, /answered the photo post of shop\/1 with a redirect, which is not followed.*facebook recorded unknown on draft shop\/1/);
	graph.scripted.set("photos", "not-json");
	const said = await refusal(run("publish", "1", "--decision", "SH-D4"));
	assert.equal(said, "instance (unnamed): the answer for the photo post of shop/1 is not JSON; facebook recorded unknown on draft shop/1: nothing retries on its own; check arthur meta posts before asking again");
	assert.deepEqual(state("1"), { state: "unknown", line: "instance (unnamed): the answer for the photo post of shop/1 is not JSON" });
	// An unknown draft is not edited or dropped, but a new yes may send it again once the agent checked the Page.
	graph.scripted.delete("photos");
	assert.equal((await run("publish", "1", "--decision", "SH-D5")).code, 0);
	assert.equal(state("1")?.state, "published");
});

test("a write the server cannot be reached for is recorded unknown too, the write may have gone through", async (t) => {
	// Nothing listens on port 9: fetch refuses at once, and the verdict stays unknown.
	const { run, file, state } = await load(t, "http://127.0.0.1:9/v27.0");
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Unreachable"));
	const said = await refusal(run("publish", "1", "--decision", "SH-D1"));
	assert.match(said, /cannot reach http:\/\/127\.0\.0\.1:9\/v27\.0 for the post of shop\/1.*facebook recorded unknown on draft shop\/1/);
	assert.equal(state("1")?.state, "unknown");
});

test("schedule takes a wall time in the config's timeZone or an ISO offset, 10 minutes to 30 days ahead, keys the UTC minute, and unschedule deletes the scheduled post", async (t) => {
	const graph = await fakeGraph(t);
	const { run, uses, file, key, state } = await load(t, graph.url, "Europe/Warsaw");
	await run("draft", "new", "--networks", "facebook", "--text-file", file("New year post"));
	const plain = await key("1");
	graph.seen.length = 0;
	// 18:00 in Warsaw that winter day is 17:00Z; the key carries the UTC minute and a hash that includes it.
	const asked = await run("schedule", "1", "--at", "2026-12-20T18:00");
	const line = asked.out.split("\n")[1] ?? "";
	assert.match(line, /^arthur decision ask --kind outside --what 'meta schedule shop\/1 2026-12-20T17:00Z [0-9a-f]{12}' --question '<what he decides>' --option '<the approval>' --project shop$/);
	const hash = /schedule shop\/1 2026-12-20T17:00Z ([0-9a-f]{12})/.exec(line)?.[1];
	assert.notEqual(hash, plain, "the schedule hash includes the time");
	assert.deepEqual([graph.seen, uses], [[], []], "nothing sent without a decision");
	const sent = await run("schedule", "1", "--at", "2026-12-20T18:00", "--decision", "SH-D5");
	assert.deepEqual(uses, [{ id: "SH-D5", what: `meta schedule shop/1 2026-12-20T17:00Z ${hash}`, kind: "outside", use: "meta schedule shop/1", project: "shop" }]);
	assert.deepEqual(sent, { code: 0, out: `facebook: scheduled ${PAGE.id}_1075688055816001 for 2026-12-20T17:00Z`, err: "" });
	const [posted] = graph.seen;
	assert.deepEqual([posted?.path, posted?.fields], [`/v27.0/${PAGE.id}/feed`, { message: "New year post", published: "false", scheduled_publish_time: String(Date.parse("2026-12-20T17:00:00Z") / 1000) }]);
	assert.deepEqual(state("1"), { state: "scheduled", id: `${PAGE.id}_1075688055816001`, at: "2026-12-20T17:00Z" });
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D6")), `draft shop/1 is scheduled on facebook (${PAGE.id}_1075688055816001): unschedule it first`);
	// Unschedule reads the scheduled post (it still exists), deletes it, and the draft is a draft again.
	graph.seen.length = 0;
	uses.length = 0;
	const back = await run("unschedule", "1", "--decision", "SH-D7");
	assert.deepEqual(uses, [{ id: "SH-D7", what: `meta unschedule shop/1 ${PAGE.id}_1075688055816001 ${plain}`, kind: "outside", use: "meta unschedule shop/1", project: "shop" }]);
	assert.deepEqual(back, { code: 0, out: `facebook: unscheduled ${PAGE.id}_1075688055816001; draft shop/1 is a draft again`, err: "" });
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path]), [["GET", `/v27.0/${PAGE.id}_1075688055816001`], ["DELETE", `/v27.0/${PAGE.id}_1075688055816001`]]);
	assert.deepEqual(state("1"), { state: "draft" });
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D8")), "draft shop/1 is draft on facebook, not scheduled: nothing to unschedule");
	// A published post is never DELETEd by unschedule: only a scheduled one.
	await run("publish", "1", "--decision", "SH-D9");
	graph.seen.length = 0;
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D10")), "draft shop/1 is published on facebook, not scheduled: nothing to unschedule");
	assert.deepEqual(graph.seen, [], "nothing is deleted");
});

test("a schedule time in the past, under 10 minutes or over 30 days away, or in no readable form, is refused before any request and before the decision", async (t) => {
	const graph = await fakeGraph(t);
	const { run, uses, file } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Too soon"));
	graph.seen.length = 0;
	const wrong = (at: string) => refusal(run("schedule", "1", "--at", at, "--decision", "SH-D1"));
	assert.equal(await wrong("2026-12-10T10:00"), "--at 2026-12-10T10:00 (2026-12-10T10:00Z) is past or under 10 minutes away: Facebook schedules 10 minutes to 30 days ahead");
	assert.equal(await wrong("2026-12-14T12:09"), "--at 2026-12-14T12:09 (2026-12-14T12:09Z) is past or under 10 minutes away: Facebook schedules 10 minutes to 30 days ahead");
	assert.equal(await wrong("2027-01-13T12:01"), "--at 2027-01-13T12:01 (2027-01-13T12:01Z) is over 30 days away: Facebook schedules 10 minutes to 30 days ahead");
	assert.equal(await wrong("2026-12-20T18:00:00"), "--at 2026-12-20T18:00:00: YYYY-MM-DDTHH:MM in UTC (the config's timeZone), or an ISO time with an offset");
	assert.equal(await wrong("tomorrow"), "--at tomorrow: YYYY-MM-DDTHH:MM in UTC (the config's timeZone), or an ISO time with an offset");
	assert.equal(await wrong("2026-02-30T10:00"), "--at 2026-02-30T10:00: YYYY-MM-DDTHH:MM in UTC (the config's timeZone), or an ISO time with an offset");
	// Shaped as a wall time but no date at all: refused the same way, never a crash.
	assert.equal(await wrong("2026-13-01T10:00"), "--at 2026-13-01T10:00: YYYY-MM-DDTHH:MM in UTC (the config's timeZone), or an ISO time with an offset");
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
	// An ISO time with an offset lands on the same minute; 12:10 exactly is 10 minutes ahead and passes.
	assert.equal((await run("schedule", "1", "--at", "2026-12-14T13:10:00+01:00", "--decision", "SH-D2")).code, 0);
});

test("delete needs the owner's key of that network and post, deletes on Facebook, and a draft that published the post becomes a draft again", async (t) => {
	const graph = await fakeGraph(t);
	const { run, gate, uses, file, state } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Short lived"));
	await run("publish", "1", "--decision", "SH-D1");
	const post = `${PAGE.id}_1075688055816001`;
	graph.seen.length = 0;
	uses.length = 0;
	const bare = await run("delete", "facebook", post);
	assert.deepEqual([bare.code, bare.out.split("\n")[1]], [1, `arthur decision ask --kind outside --what 'meta delete shop/facebook/${post}' --question '<what he decides>' --option '<the approval>' --project shop`]);
	assert.deepEqual([graph.seen, uses], [[], []], "nothing sent without a decision");
	const gone = await run("delete", "facebook", post, "--decision", "SH-D9");
	assert.deepEqual(uses, [{ id: "SH-D9", what: `meta delete shop/facebook/${post}`, kind: "outside", use: `meta delete shop/facebook/${post}`, project: "shop" }]);
	assert.deepEqual(gone, { code: 0, out: `facebook ${post} deleted`, err: "" });
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path]), [["DELETE", `/v27.0/${post}`]]);
	assert.deepEqual(state("1"), { state: "draft" }, "the draft that published it starts over");
	assert.equal(await refusal(run("delete", "x", post, "--decision", "SH-D9")), "x is not a network arthur meta deletes from: facebook or instagram");
	assert.equal(await refusal(run("delete", "facebook", "../9", "--decision", "SH-D9")), "../9 is not a post id (<page id>_<post id>); arthur meta posts lists them");
	assert.equal(await refusal(run("delete", "facebook", "1063068124", "--decision", "SH-D9")), "1063068124 is not a post id (<page id>_<post id>); arthur meta posts lists them");
	gate.why = "SH-D9 was used already (meta delete shop/facebook/1); ask the owner again";
	graph.seen.length = 0;
	assert.equal(await refusal(run("delete", "facebook", post, "--decision", "SH-D9")), gate.why);
	assert.deepEqual(graph.seen, [], "a refused decision sends nothing");
});

// AR0785: delete touches only the project's own Page: a post id of another Page (a token that reaches several Pages
// could delete there) is refused before the decision and before any request.
test("delete refuses a post id that is not the project's Page's, before the decision and before any request", async (t) => {
	const graph = await fakeGraph(t);
	const { run, uses } = await load(t, graph.url);
	graph.seen.length = 0;
	const wrong = (post: string) => refusal(run("delete", "facebook", post, "--decision", "SH-D1"));
	assert.equal(await wrong("999943217654321_77"), `999943217654321_77 is not on project shop's Page (${PAGE.id}_...); arthur meta posts lists them`);
	assert.equal(await wrong(`${PAGE.id}4_77`), `${PAGE.id}4_77 is not on project shop's Page (${PAGE.id}_...); arthur meta posts lists them`, "a longer id the Page's digits begin is another Page");
	// The shape's limits, each side 1 to 30 digits: at each bound the exact line says which check refused.
	const shape = (post: string) => `${post} is not a post id (<page id>_<post id>); arthur meta posts lists them`;
	const page = (post: string) => `${post} is not on project shop's Page (${PAGE.id}_...); arthur meta posts lists them`;
	assert.equal(await wrong("9_1"), page("9_1"), "one digit is a well-formed id, just another Page's");
	assert.equal(await wrong(`${"9".repeat(30)}_1`), page(`${"9".repeat(30)}_1`), "30 digits still well-formed");
	assert.equal(await wrong(`${"9".repeat(31)}_1`), shape(`${"9".repeat(31)}_1`), "31 digits is no post id");
	assert.equal(await wrong(`${PAGE.id}_${"9".repeat(31)}`), shape(`${PAGE.id}_${"9".repeat(31)}`));
	assert.equal(await wrong("_9"), shape("_9"));
	assert.equal(await wrong(`${PAGE.id}_`), shape(`${PAGE.id}_`));
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
	// A post of the project's own Page passes the check and reaches the gate.
	assert.equal((await run("delete", "facebook", `${PAGE.id}_8`, "--decision", "SH-D1")).code, 0);
	assert.equal((await run("delete", "facebook", `${PAGE.id}_${"9".repeat(30)}`, "--decision", "SH-D2")).code, 0, "a 30-digit post part is the limit, in");
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path]), [["DELETE", `/v27.0/${PAGE.id}_8`], ["DELETE", `/v27.0/${PAGE.id}_${"9".repeat(30)}`]]);
});

// AR0785: unschedule's key names the post it deletes, so the yes the owner gave fits that post alone: an id rewritten
// in draft.json after his yes makes another key, which decision-use.ts refuses before any request.
test("unschedule keys the scheduled post's id; an id rewritten in draft.json after the yes is refused before any request", async (t) => {
	const graph = await fakeGraph(t);
	const { run, gate, folder, file, state } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Night post"));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	const post = `${PAGE.id}_1075688055816001`;
	// The ask line names the post the yes would delete.
	const asked = await run("unschedule", "1");
	const key = /--what '([^']+)'/.exec(asked.out.split("\n")[1] ?? "")?.[1] ?? "";
	assert.match(key, new RegExp(`^meta unschedule shop/1 ${post} [0-9a-f]{12}$`));
	// The owner said yes to that key; the id is rewritten after it, and the key the write asks with no longer matches.
	gate.approved = key;
	const path = join(folder, "drafts", "shop", "1", "draft.json");
	const draft = JSON.parse(readFileSync(path, "utf8")) as Draft;
	writeFileSync(path, JSON.stringify({ ...draft, states: { ...draft.states, facebook: { ...draft.states.facebook, id: `${PAGE.id}_666` } } }));
	graph.seen.length = 0;
	const edited = key.replace(post, `${PAGE.id}_666`);
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D2")), `SH-D2 lets through ${key}, not ${edited}: the draft, time or post changed since his yes; ask the owner again with --what '${edited}'`);
	assert.equal(graph.seen.length, 0, "the fake Graph API gets no request");
	assert.equal(state("1")?.id, `${PAGE.id}_666`, "the draft stays as the hand left it");
	// With the id the owner saw back in place, the same yes deletes that post alone.
	writeFileSync(path, JSON.stringify({ ...draft, states: { ...draft.states, facebook: { ...draft.states.facebook, id: post } } }));
	const back = await run("unschedule", "1", "--decision", "SH-D2");
	assert.deepEqual([back.code, graph.seen.map((each) => [each.method, each.path])], [0, [["GET", `/v27.0/${post}`], ["DELETE", `/v27.0/${post}`]]]);
});

// AR0794: Facebook publishes a scheduled post on its own at the slot. From the slot on it is a live public post: unschedule,
// publish and schedule refuse before the decision and before any request, naming the documented delete, which frees the draft.
test("from the slot on, unschedule, publish and schedule refuse naming delete facebook, and that delete frees the draft", async (t) => {
	const graph = await fakeGraph(t);
	const { run, uses, file, state, setNow } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Launch post"));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	const post = `${PAGE.id}_1075688055816001`;
	// One second before the slot the post is still scheduled: unschedule deletes it.
	setNow(new Date("2026-12-20T16:59:59Z"));
	graph.seen.length = 0;
	const back = await run("unschedule", "1", "--decision", "SH-D2");
	assert.deepEqual([back.code, graph.seen.map((each) => [each.method, each.path]), state("1")], [0, [["GET", `/v27.0/${post}`], ["DELETE", `/v27.0/${post}`]], { state: "draft" }]);
	// At the slot the post is live: refused before the decision and before any request, in the same words for each verb.
	setNow(new Date("2026-12-14T12:00:00Z"));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D3");
	setNow(new Date("2026-12-20T17:00:00Z"));
	graph.seen.length = 0;
	uses.length = 0;
	const gone = `draft shop/1's scheduled facebook post went live at 2026-12-20T17:00Z: arthur meta delete facebook ${post} removes it from the Page`;
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D4")), gone);
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D4")), gone);
	assert.equal(await refusal(run("schedule", "1", "--at", "2026-12-21T12:00", "--decision", "SH-D4")), gone);
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
	assert.deepEqual(state("1"), { state: "scheduled", id: post, at: "2026-12-20T17:00Z" }, "the refusals touch nothing");
	// The named delete removes the live post and frees the draft, which can be dropped (or edited) again.
	const freed = await run("delete", "facebook", post, "--decision", "SH-D5");
	assert.deepEqual([freed.code, freed.out, state("1")], [0, `facebook ${post} deleted`, { state: "draft" }]);
	assert.equal((await run("draft", "drop", "1")).out, "draft shop/1 dropped");
	// A scheduled post deleted before its slot (the documented way to cancel and remove it) frees its draft the same way.
	setNow(new Date("2026-12-14T12:00:00Z"));
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Second launch"));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D6");
	const dropped = await run("delete", "facebook", post, "--decision", "SH-D7");
	assert.deepEqual([dropped.code, state("1")], [0, { state: "draft" }]);
});

// AR0794: unschedule takes `state.id` and `at` from draft.json, which a hand can edit after the yes: an id that is not a post
// of the project's own Page (the check delete uses, AR0785) and an `at` that proves nothing are each refused, nothing sent.
test("unschedule refuses an id off the project's Page and an at that is not a time, before the decision and any request", async (t) => {
	const graph = await fakeGraph(t);
	const { run, uses, folder, file } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Hand edited"));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	const post = `${PAGE.id}_1075688055816001`;
	const path = join(folder, "drafts", "shop", "1", "draft.json");
	const saved = JSON.parse(readFileSync(path, "utf8")) as Draft;
	const put = (facebook: object) => writeFileSync(path, JSON.stringify({ ...saved, states: { facebook } }));
	graph.seen.length = 0;
	uses.length = 0;
	const wrong = (facebook: object) => {
		put(facebook);
		return refusal(run("unschedule", "1", "--decision", "SH-D2"));
	};
	const page = (id: string) => `draft shop/1's facebook id (${id}) is not on project shop's Page (${PAGE.id}_...); arthur meta scheduled shows what Facebook holds`;
	assert.equal(await wrong({ state: "scheduled", id: "999943217654321_77", at: "2026-12-20T17:00Z" }), page("999943217654321_77"), "another Page's post");
	assert.equal(await wrong({ state: "scheduled", id: `${PAGE.id}4_77`, at: "2026-12-20T17:00Z" }), page(`${PAGE.id}4_77`), "a longer id the Page's digits begin is another Page");
	assert.equal(await wrong({ state: "scheduled", id: `${PAGE.id}_${"9".repeat(31)}`, at: "2026-12-20T17:00Z" }), page(`${PAGE.id}_${"9".repeat(31)}`), "no post id shape");
	assert.equal(await wrong({ state: "scheduled", id: `${PAGE.id}_`, at: "2026-12-20T17:00Z" }), page(`${PAGE.id}_`), "nothing after the underscore");
	assert.equal(await wrong({ state: "scheduled", id: `${PAGE.id}_12a`, at: "2026-12-20T17:00Z" }), page(`${PAGE.id}_12a`), "not digits");
	const broken = (at: string | undefined) => `draft shop/1's facebook at (${at}) is not a time, so the slot cannot be checked: arthur meta scheduled shows what Facebook holds`;
	assert.equal(await wrong({ state: "scheduled", id: post, at: "soon" }), broken("soon"));
	assert.equal(await wrong({ state: "scheduled", id: post }), broken(undefined));
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
	// A scheduled draft a hand edit left without an id names no delete of "undefined": the plain scheduled refusal.
	put({ state: "scheduled", at: "2026-12-01T00:00Z" });
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D2")), "draft shop/1 is scheduled on facebook (undefined): unschedule it first");
	// With a post id of the Page, 1 digit and 30 digits (the shape's bounds), the same unschedule goes through.
	put({ state: "scheduled", id: `${PAGE.id}_7`, at: "2026-12-20T17:00Z" });
	assert.equal((await run("unschedule", "1", "--decision", "SH-D2")).code, 0);
	put({ state: "scheduled", id: `${PAGE.id}_${"9".repeat(30)}`, at: "2026-12-20T17:00Z" });
	assert.equal((await run("unschedule", "1", "--decision", "SH-D3")).code, 0);
	const sent = [`${PAGE.id}_7`, `${PAGE.id}_${"9".repeat(30)}`].flatMap((id) => [["GET", `/v27.0/${id}`], ["DELETE", `/v27.0/${id}`]]);
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path]), sent);
});

// AR0794: delete frees exactly the draft whose published or scheduled facebook post it deleted: another post's draft
// and a state the owner has not settled (an unknown write) stay as they are.
test("delete resets only the draft of the post it deleted, never another id or an unknown state", async (t) => {
	const graph = await fakeGraph(t);
	const { run, folder, file, state } = await load(t, graph.url);
	for (const text of ["One", "Two", "Three"]) await run("draft", "new", "--networks", "facebook", "--text-file", file(text));
	const post = `${PAGE.id}_1075688055816001`;
	const write = (n: string, facebook: object) => {
		const path = join(folder, "drafts", "shop", n, "draft.json");
		const draft = JSON.parse(readFileSync(path, "utf8")) as Draft;
		writeFileSync(path, JSON.stringify({ ...draft, states: { facebook } }));
	};
	write("1", { state: "scheduled", id: post, at: "2026-12-20T17:00Z" });
	write("2", { state: "scheduled", id: `${PAGE.id}_42`, at: "2026-12-20T17:00Z" });
	write("3", { state: "unknown", id: post });
	assert.equal((await run("delete", "facebook", post, "--decision", "SH-D1")).code, 0);
	assert.deepEqual(
		[state("1"), state("2"), state("3")],
		[{ state: "draft" }, { state: "scheduled", id: `${PAGE.id}_42`, at: "2026-12-20T17:00Z" }, { state: "unknown", id: post }],
		"only the deleted post's scheduled draft starts over",
	);
});

// A draft's facebook state written as a hand or an older arthur meta left it.
function putFacebook(folder: string, n: string, facebook: object): void {
	const path = join(folder, "drafts", "shop", n, "draft.json");
	writeFileSync(path, JSON.stringify({ ...(JSON.parse(readFileSync(path, "utf8")) as Draft), states: { facebook } }));
}

// A Page post holding the photo `photo`, as the scheduled_posts edge answers it with attachments{target{id}}.
const holding = (id: string, photo: string) => ({ id, message: "Photo post", scheduled_publish_time: 1797786000, attachments: { data: [{ target: { id: photo } }] } });

// AR0802: Meta answers a scheduled photo with its bare photo id, no post_id. Schedule records the post that holds the photo,
// found among the Page's scheduled posts by its attachment, never a join of the Page id and the photo id.
test("a scheduled photo Meta answers with its bare photo id is recorded as the post holding it, and unscheduled end to end", async (t) => {
	const graph = await fakeGraph(t, { bareSchedule: true });
	const { run, uses, file, state } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Photo post"), "--picture", file(JPEG));
	graph.seen.length = 0;
	const post = `${PAGE.id}_${SCHEDULED}`;
	const sent = await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	assert.deepEqual(sent, { code: 0, out: `facebook: scheduled ${post} for 2026-12-20T17:00Z`, err: "" });
	const lookup = ["GET", `/v27.0/${PAGE.id}/scheduled_posts`, { fields: "id,attachments{target{id}}", limit: "100" }];
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path, each.query]), [["POST", `/v27.0/${PAGE.id}/photos`, {}], lookup]);
	assert.deepEqual(state("1"), { state: "scheduled", id: post, at: "2026-12-20T17:00Z" });
	// Unschedule asks the owner first, nothing sent; on his yes it reads that post and deletes it, no refusal.
	graph.seen.length = 0;
	uses.length = 0;
	const asked = await run("unschedule", "1");
	assert.match(asked.out.split("\n")[1] ?? "", new RegExp(`--what 'meta unschedule shop/1 ${post} [0-9a-f]{12}'`));
	assert.deepEqual([graph.seen, uses], [[], []], "nothing sent, no decision used");
	const back = await run("unschedule", "1", "--decision", "SH-D2");
	assert.deepEqual(back, { code: 0, out: `facebook: unscheduled ${post}; draft shop/1 is a draft again`, err: "" });
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path]), [["GET", `/v27.0/${post}`], ["DELETE", `/v27.0/${post}`]]);
	assert.deepEqual(state("1"), { state: "draft" });
});

test("a scheduled photo whose post is not found, is another Page's or cannot be read keeps its photo id; the lookup pages by cursor, 10 pages at most", async (t) => {
	const graph = await fakeGraph(t, { bareSchedule: true });
	const { run, folder, file, state } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Photo post"), "--picture", file(JPEG));
	const schedule = async (script: Scripted) => {
		graph.scripted.set("scheduled_posts", script);
		putFacebook(folder, "1", { state: "draft" });
		graph.seen.length = 0;
		const { code, out } = await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
		return [code, out, state("1")?.id, graph.seen.filter((each) => each.method === "GET").map((each) => each.query.after ?? "")];
	};
	const kept = (reads: string[]) => [0, `facebook: scheduled ${PHOTO} for 2026-12-20T17:00Z`, PHOTO, reads];
	const cursors = { before: "b", after: "a" };
	assert.deepEqual(await schedule(graphError(500, 1, "An unknown error occurred")), kept([""]), "a lookup Meta refuses: the photo is scheduled all the same");
	assert.deepEqual(await schedule({ pages: () => ({ data: [], paging: { cursors } }) }), kept([""]), "no scheduled post holds it");
	assert.deepEqual(await schedule({ pages: () => ({ data: [holding("999943217654321_77", PHOTO)], paging: { cursors } }) }), kept([""]), "another Page's post");
	assert.deepEqual(await schedule({ pages: () => ({ data: [holding(`${PAGE.id}_12a`, PHOTO)], paging: { cursors } }) }), kept([""]), "no post id");
	assert.deepEqual(await schedule({ pages: () => ({ data: [holding(`${PAGE.id}_${"9".repeat(31)}`, PHOTO)], paging: { cursors } }) }), kept([""]), "31 digits is no post id");
	assert.deepEqual(await schedule({ pages: () => ({ data: [holding(`${PAGE.id}_`, PHOTO)], paging: { cursors } }) }), kept([""]), "nothing after the underscore is no post id");
	const longest = `${PAGE.id}_${"9".repeat(30)}`;
	assert.deepEqual(await schedule({ pages: () => ({ data: [holding(longest, PHOTO)], paging: { cursors } }) }), [0, `facebook: scheduled ${longest} for 2026-12-20T17:00Z`, longest, [""]], "30 digits is");
	assert.deepEqual(await schedule({ pages: () => ({ data: [], paging: { next: "https://graph.facebook.com/v27.0/next" } }) }), kept([""]), "a next page without its cursor: unread, the photo id kept");
	const endless = () => ({ data: [holding(`${PAGE.id}_5`, "1063068125")], paging: { cursors, next: "https://graph.facebook.com/v27.0/next" } });
	assert.deepEqual(await schedule({ pages: endless }), kept(["", ...Array<string>(9).fill("a")]), "ten pages, then it stops");
	const next = { cursors: { before: "b", after: "P2" }, next: "https://graph.facebook.com/v27.0/next" };
	const second = (query: Readonly<Record<string, string>>) => (query.after === "P2" ? { data: [holding(`${PAGE.id}_6`, PHOTO)], paging: { cursors } } : { data: [holding(`${PAGE.id}_5`, "1063068125")], paging: next });
	assert.deepEqual(await schedule({ pages: second }), [0, `facebook: scheduled ${PAGE.id}_6 for 2026-12-20T17:00Z`, `${PAGE.id}_6`, ["", "P2"]], "found on the second page, asked by its cursor");
});

// AR0802: a draft an older arthur meta scheduled keeps the bare photo id (a project's draft 4); unschedule takes it, looks up
// the post holding it after the owner's yes, and when no scheduled post holds it any more frees the draft with nothing sent.
test("unschedule of a draft that kept the bare photo id deletes the post holding it, or frees the draft when none does", async (t) => {
	const post = `${PAGE.id}_${SCHEDULED}`;
	const graph = await fakeGraph(t, { scheduled: [holding(post, PHOTO)] });
	const { run, uses, folder, file, state, setNow } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Photo post"));
	putFacebook(folder, "1", { state: "scheduled", id: PHOTO, at: "2026-12-20T17:00Z" });
	graph.seen.length = 0;
	const asked = await run("unschedule", "1");
	assert.match(asked.out.split("\n")[1] ?? "", new RegExp(`--what 'meta unschedule shop/1 ${PHOTO} [0-9a-f]{12}'`));
	assert.deepEqual([graph.seen, uses], [[], []], "nothing sent before the decision");
	const back = await run("unschedule", "1", "--decision", "SH-D1");
	assert.deepEqual(back, { code: 0, out: `facebook: unscheduled ${post}; draft shop/1 is a draft again`, err: "" });
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path]), [["GET", `/v27.0/${PAGE.id}/scheduled_posts`], ["DELETE", `/v27.0/${post}`]]);
	assert.deepEqual(state("1"), { state: "draft" });
	// No scheduled post holds the photo (its post was deleted): the draft is a draft again, nothing deleted.
	putFacebook(folder, "1", { state: "scheduled", id: "1063068125", at: "2026-12-20T17:00Z" });
	graph.seen.length = 0;
	const freed = await run("unschedule", "1", "--decision", "SH-D2");
	assert.deepEqual(freed, { code: 0, out: "facebook: 1063068125 is no longer scheduled on Meta, nothing deleted; draft shop/1 is a draft again", err: "" });
	assert.deepEqual([graph.seen.map((each) => each.method), state("1")], [["GET"], { state: "draft" }]);
	// A bare id is 1 to 30 digits; anything else is refused before the decision and before any request.
	graph.seen.length = 0;
	uses.length = 0;
	for (const id of ["9".repeat(31), "12a"]) {
		putFacebook(folder, "1", { state: "scheduled", id, at: "2026-12-20T17:00Z" });
		assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D3")), `draft shop/1's facebook id (${id}) is not on project shop's Page (${PAGE.id}_...); arthur meta scheduled shows what Facebook holds`);
	}
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
	// A lookup that cannot read the edge to its end (over 10 pages, or a next page without its cursor) proves nothing gone:
	// refused, the draft left scheduled, nothing deleted.
	const id = "9".repeat(30);
	const unread = `instance (unnamed): the scheduled posts of shop were not read to their end (over 10 pages, or a next page without its cursor), so photo ${id} was not found: arthur meta scheduled shows them`;
	for (const paging of [{ cursors: { before: "b", after: "a" }, next: "https://graph.facebook.com/v27.0/next" }, { next: "https://graph.facebook.com/v27.0/next" }]) {
		graph.scripted.set("scheduled_posts", { pages: () => ({ data: [], paging }) });
		putFacebook(folder, "1", { state: "scheduled", id, at: "2026-12-20T17:00Z" });
		graph.seen.length = 0;
		assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D4")), unread);
		assert.deepEqual([state("1")?.state, graph.seen.filter((each) => each.method === "DELETE")], ["scheduled", []]);
	}
	// From the slot on, the refusal names the delete that works: the post id, which a bare photo id is not.
	setNow(new Date("2026-12-20T17:00:00Z"));
	putFacebook(folder, "1", { state: "scheduled", id: PHOTO, at: "2026-12-20T17:00Z" });
	const live = `draft shop/1's scheduled facebook post went live at 2026-12-20T17:00Z: arthur meta delete facebook <page id>_<post id> (arthur meta posts lists it; photo ${PHOTO}) removes it from the Page`;
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D5")), live);
});

// AR0802: a draft left scheduled for a post already deleted on Meta (deleted by hand, or by an older delete that missed the
// draft) is freed by unschedule: Meta answers the post does not exist, so nothing is deleted and the draft is a draft again.
test("unschedule of a post Meta answers does not exist frees the draft with no write; any other failed read leaves it scheduled", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Deleted post"));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	const post = `${PAGE.id}_1075688055816001`;
	const said = `Unsupported get request. Object with ID '${post}' does not exist, cannot be loaded due to missing permissions, or does not support this operation`;
	for (const [code, subcode] of [[100, undefined], [1, 33]] as const) {
		graph.scripted.set("post", graphError(400, code, said, subcode, undefined, {}));
		graph.seen.length = 0;
		assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D2")), `instance (unnamed): error ${code} for the scheduled post ${post} of shop: ${said}`);
		assert.deepEqual([graph.seen.map((each) => each.method), state("1")?.state], [["GET"], "scheduled"], `${code}/${subcode}: not proof the post is gone`);
	}
	graph.scripted.set("post", graphError(400, 100, said, 33));
	graph.seen.length = 0;
	const freed = await run("unschedule", "1", "--decision", "SH-D3");
	assert.deepEqual(freed, { code: 0, out: `facebook: ${post} is no longer scheduled on Meta, nothing deleted; draft shop/1 is a draft again`, err: "" });
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path, each.query]), [["GET", `/v27.0/${post}`, { fields: "id" }]], "a read, no write");
	assert.deepEqual(state("1"), { state: "draft" });
});

// AR0802: delete takes the full post id; a draft that kept the bare photo id of that post is freed too, the post's photos read
// after the owner's yes and before the delete, and only when a draft holds such an id.
test("delete facebook frees the draft that kept the post's bare photo id as well as the one that kept its post id", async (t) => {
	const post = `${PAGE.id}_${SCHEDULED}`;
	const graph = await fakeGraph(t, { scheduled: [holding(post, PHOTO)] });
	const { run, uses, folder, file, state } = await load(t, graph.url);
	for (const text of ["One", "Two", "Three", "Four"]) await run("draft", "new", "--networks", "facebook", "--text-file", file(text));
	putFacebook(folder, "1", { state: "scheduled", id: PHOTO, at: "2026-12-20T17:00Z" });
	putFacebook(folder, "2", { state: "scheduled", id: post, at: "2026-12-20T17:00Z" });
	putFacebook(folder, "3", { state: "scheduled", id: "1063068125", at: "2026-12-20T17:00Z" });
	putFacebook(folder, "4", { state: "published", id: PHOTO, link: "https://www.facebook.com/1" });
	graph.seen.length = 0;
	assert.equal((await run("delete", "facebook", post)).code, 1);
	assert.deepEqual([graph.seen, uses], [[], []], "nothing read before the decision");
	assert.equal((await run("delete", "facebook", post, "--decision", "SH-D1")).code, 0);
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path, each.query]), [["GET", `/v27.0/${post}`, { fields: "id,attachments{target{id}}" }], ["DELETE", `/v27.0/${post}`, {}]]);
	assert.deepEqual(
		[state("1"), state("2"), state("3"), state("4")],
		[{ state: "draft" }, { state: "draft" }, { state: "scheduled", id: "1063068125", at: "2026-12-20T17:00Z" }, { state: "draft" }],
		"the post's photo and the post itself, in either state, never another photo",
	);
});
