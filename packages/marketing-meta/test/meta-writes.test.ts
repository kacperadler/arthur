import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { marketingMeta } from "../src/marketing-meta.ts";
import type { Draft } from "../src/drafts.ts";
import { fakeGraph, graphError, PAGE, TOKEN } from "./fake-graph.ts";

// `arthur meta publish|schedule|unschedule|delete` on the fake host, against the fake Graph API (spec/roadmap.md,
// entry 123): each write goes out only on the owner's recorded `outside` decision, asked of `decision.owner` with the
// draft's exact key; without `--decision` nothing is sent and the exact ask line prints. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const IG = PAGE.instagram?.id ?? "";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);
const PROJECTS = [{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id, instagram: IG }) }];

// The plugin on a fake host whose clock stands at 2026-12-14T12:00:00Z; `gate.why` is what the fake `decision.owner`
// answers, `uses` what it was asked, `key(n)` the draft's key hash from draft show.
async function load(t: TestContext, url: string, timeZone = "UTC") {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV, timeZone, now: new Date("2026-12-14T12:00:00Z") });
	fake.provide("projects", () => PROJECTS);
	const gate = { why: "" };
	const uses: unknown[] = [];
	fake.provide("decision.owner", (use: unknown) => {
		uses.push(use);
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
	assert.deepEqual(uses, [{ id: "SH-D12", what: `meta publish shop/1 ${hash}`, kind: "outside", use: "meta publish shop/1" }]);
	assert.deepEqual(sent, { code: 0, out: `facebook: published ${PAGE.id}_1063068124 https://www.facebook.com/${PAGE.id}_1063068124\ninstagram: stays a draft; its writes come with roadmap entry 124`, err: "" });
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
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D13")), `draft shop/1 is published on facebook (${PAGE.id}_1063068124): delete it, or make a new draft`);
});

test("a text-only draft goes to the feed; a draft without facebook, a missing draft and a bad number are refused before anything is asked", async (t) => {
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
	assert.equal(await refusal(run("publish", "2", "--decision", "SH-D2")), "draft shop/2 has no facebook network: Instagram's writes come with roadmap entry 124");
	assert.equal(await refusal(run("publish", "9", "--decision", "SH-D2")), "draft shop/9 does not exist; arthur meta drafts lists them");
	assert.equal(await refusal(run("publish", "x", "--decision", "SH-D2")), "x is not a draft number; arthur meta drafts lists them");
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
});

test("a post Meta refuses (100, 324, 368) is recorded failed with Meta's line; one Meta never answered is recorded unknown and never retried on its own", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook", "--text-file", file("Hopeful"), "--picture", file(JPEG));
	for (const [code, line] of [[100, "Invalid parameter"], [324, "Missing or invalid image file"], [368, "The action attempted has been deemed abusive or is otherwise disallowed"]] as const) {
		graph.scripted.set("photos", graphError(400, code, line));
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
	assert.deepEqual(uses, [{ id: "SH-D5", what: `meta schedule shop/1 2026-12-20T17:00Z ${hash}`, kind: "outside", use: "meta schedule shop/1" }]);
	assert.deepEqual(sent, { code: 0, out: `facebook: scheduled ${PAGE.id}_1075688055816001 for 2026-12-20T17:00Z`, err: "" });
	const [posted] = graph.seen;
	assert.deepEqual([posted?.path, posted?.fields], [`/v27.0/${PAGE.id}/feed`, { message: "New year post", published: "false", scheduled_publish_time: String(Date.parse("2026-12-20T17:00:00Z") / 1000) }]);
	assert.deepEqual(state("1"), { state: "scheduled", id: `${PAGE.id}_1075688055816001`, at: "2026-12-20T17:00Z" });
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D6")), `draft shop/1 is scheduled on facebook (${PAGE.id}_1075688055816001): unschedule it first`);
	// Unschedule deletes the scheduled post and the draft is a draft again.
	graph.seen.length = 0;
	uses.length = 0;
	const back = await run("unschedule", "1", "--decision", "SH-D7");
	assert.deepEqual(uses, [{ id: "SH-D7", what: `meta unschedule shop/1 ${plain}`, kind: "outside", use: "meta unschedule shop/1" }]);
	assert.deepEqual(back, { code: 0, out: `facebook: unscheduled ${PAGE.id}_1075688055816001; draft shop/1 is a draft again`, err: "" });
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path]), [["DELETE", `/v27.0/${PAGE.id}_1075688055816001`]]);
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
	assert.deepEqual(uses, [{ id: "SH-D9", what: `meta delete shop/facebook/${post}`, kind: "outside", use: `meta delete shop/facebook/${post}` }]);
	assert.deepEqual(gone, { code: 0, out: `facebook ${post} deleted`, err: "" });
	assert.deepEqual(graph.seen.map((each) => [each.method, each.path]), [["DELETE", `/v27.0/${post}`]]);
	assert.deepEqual(state("1"), { state: "draft" }, "the draft that published it starts over");
	assert.equal(await refusal(run("delete", "instagram", post, "--decision", "SH-D9")), "instagram is not a network arthur meta deletes from: facebook (Instagram's writes come with roadmap entry 124)");
	assert.equal(await refusal(run("delete", "facebook", "../9", "--decision", "SH-D9")), "../9 is not a post id; arthur meta posts lists them");
	gate.why = "SH-D9 was used already (meta delete shop/facebook/1); ask the owner again";
	graph.seen.length = 0;
	assert.equal(await refusal(run("delete", "facebook", post, "--decision", "SH-D9")), gate.why);
	assert.deepEqual(graph.seen, [], "a refused decision sends nothing");
});
