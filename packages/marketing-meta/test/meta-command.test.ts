import assert from "node:assert/strict";
import { type TestContext, test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { mask } from "../src/graph-api.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { USAGE } from "../src/meta-usage.ts";
import { fakeGraph, graphError, PAGE, PAGE_TOKEN, TOKEN, usageHeader } from "./fake-graph.ts";

// `arthur meta status|posts|scheduled` on the fake host, against the fake Graph API answering in the shape Meta's
// v27.0 documentation shows. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const IG = PAGE.instagram?.id ?? "";

const POSTS = [
	{ id: `${PAGE.id}_2`, created_time: "2026-12-08T09:00:00+0000", permalink_url: `https://www.facebook.com/${PAGE.id}/posts/2` },
	{ id: `${PAGE.id}_1`, created_time: "2026-12-10T18:00:00+0000", message: "Winter sale\nEverything on the shelf", permalink_url: `https://www.facebook.com/${PAGE.id}/posts/1` },
];
const MEDIA = [{ id: "17895695668004550", caption: "Bronzed fonzes #sale", timestamp: "2026-12-09T22:36:43+0000", permalink: "https://www.instagram.com/p/CMebAChB/" }];
const SCHEDULED = [{ id: `${PAGE.id}_9`, message: "New year post\nwith a second line", scheduled_publish_time: 1798675200 }];

const PROJECTS = [
	{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id, instagram: IG }) },
	{ name: "site", prefix: "SI", pieces: marketingMeta.project({ page: PAGE.id }) },
	{ name: "blog", prefix: "BL", pieces: {} },
];

// The plugin set up on a fake host against the fake at `url`; `run` runs `arthur meta` and returns its exit code and
// what it printed, or rejects with its refusal.
async function load(t: TestContext, url: string, { projects = PROJECTS as readonly unknown[], actor = undefined as unknown, env = ENV as Readonly<Record<string, string>>, sessions = undefined as readonly unknown[] | undefined } = {}) {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env });
	fake.provide("projects", () => projects);
	if (actor !== undefined) fake.provide("actor", () => actor);
	if (sessions !== undefined) fake.provide("orchestration.sessions", () => sessions);
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	const run = async (project: string | undefined, ...args: string[]) => {
		const [logs, errors] = [[] as string[], [] as string[]];
		const log = t.mock.method(console, "log", (text: string) => void logs.push(text));
		const error = t.mock.method(console, "error", (text: string) => void errors.push(text));
		try {
			const code = await command?.run({ args, project });
			return { code, out: logs.join("\n"), err: errors.join("\n") };
		} finally {
			log.mock.restore();
			error.mock.restore();
		}
	};
	return Object.assign(run, { command });
}

// A refusal: one line, never a token.
async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	for (const secret of [TOKEN, PAGE_TOKEN]) assert.ok(!error.message.includes(secret), `a token appears in: ${error.message}`);
	return error.message;
}

test("status prints the token's health, the Page and the Instagram account with the posts left today; the token goes only in the header", async (t) => {
	const graph = await fakeGraph(t, { quotaUsed: 2 });
	const run = await load(t, graph.url);
	const lines = [`instance (unnamed): token valid, expires never, permissions all 8`, `page: ${PAGE.name} (${PAGE.id})`, `instagram: @acmeshop (${IG}), posts left today: 98 of 100`];
	assert.deepEqual(await run(undefined, "status"), { code: 0, out: lines.join("\n"), err: "" });
	assert.deepEqual(graph.seen.map(({ path }) => path), ["/v27.0/debug_token", `/v27.0/${PAGE.id}`, `/v27.0/${IG}`, `/v27.0/${IG}/content_publishing_limit`]);
	for (const { path, query, auth } of graph.seen) {
		assert.equal(auth, `Bearer ${TOKEN}`, path);
		assert.ok(!("access_token" in query), `the token in the URL of ${path}`);
		assert.equal("input_token" in query, path === "/v27.0/debug_token", `input_token only on debug_token, saw ${path}`);
	}
});

test("status says what the token lacks and when it ends, and that a project has its Facebook Page alone", async (t) => {
	const graph = await fakeGraph(t, { token: { is_valid: false, expires_at: 1798675200, scopes: ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "instagram_basic"] } });
	const run = await load(t, graph.url);
	const { out } = await run("site", "status");
	assert.deepEqual(out.split("\n"), [
		"instance (unnamed): token invalid (is_valid false), expires 2026-12-31, permissions missing instagram_content_publish, instagram_manage_contents, read_insights, instagram_manage_insights",
		`page: ${PAGE.name} (${PAGE.id})`,
		"instagram: none in the project's piece; the Facebook Page alone",
	]);
});

test("posts merges both networks, the newest first, a post without text as a bare line; --limit cuts the merged list", async (t) => {
	const graph = await fakeGraph(t, { posts: POSTS, media: MEDIA });
	const run = await load(t, graph.url);
	const lines = [
		`facebook ${PAGE.id}_1 2026-12-10T18:00:00+0000 https://www.facebook.com/${PAGE.id}/posts/1 Winter sale`,
		`instagram 17895695668004550 2026-12-09T22:36:43+0000 https://www.instagram.com/p/CMebAChB/ Bronzed fonzes #sale`,
		`facebook ${PAGE.id}_2 2026-12-08T09:00:00+0000 https://www.facebook.com/${PAGE.id}/posts/2`,
	];
	assert.deepEqual(await run(undefined, "posts"), { code: 0, out: lines.join("\n"), err: "" });
	// The Page is read before anything of Instagram, so a wrong link refuses first.
	assert.deepEqual(graph.seen.map(({ path }) => path), [`/v27.0/${PAGE.id}/published_posts`, `/v27.0/${PAGE.id}`, `/v27.0/${IG}/media`]);
	assert.deepEqual(await run(undefined, "posts", "--limit", "1"), { code: 0, out: lines[0], err: "" });
	const empty = await load(t, (await fakeGraph(t)).url);
	assert.deepEqual(await empty(undefined, "posts"), { code: 0, out: "no posts", err: "" });
});

test("--network keeps one network, asks the other nothing, and instagram on a Facebook-only project is refused", async (t) => {
	const graph = await fakeGraph(t, { posts: POSTS, media: MEDIA });
	const run = await load(t, graph.url);
	const facebook = await run(undefined, "posts", "--network", "facebook");
	assert.deepEqual(facebook.out.split("\n").map((line) => line.split(" ")[0]), ["facebook", "facebook"]);
	assert.deepEqual(graph.seen.map(({ path }) => path), [`/v27.0/${PAGE.id}/published_posts`], "nothing of Instagram was asked");
	graph.seen.length = 0;
	const instagram = await run(undefined, "posts", "--network", "instagram");
	assert.deepEqual(instagram.out.split("\n").map((line) => line.split(" ")[0]), ["instagram"]);
	assert.deepEqual(graph.seen.map(({ path }) => path), [`/v27.0/${PAGE.id}`, `/v27.0/${IG}/media`]);
	assert.equal(await refusal(run("site", "posts", "--network", "instagram")), "project site names no instagram in its marketingMeta.project(...); its Facebook Page alone");
});

test("a paging.next URL, which holds the token, is never printed or followed, and a text that echoes a token prints [token]", async (t) => {
	const graph = await fakeGraph(t, { posts: [{ ...POSTS[1]!, message: `see ${TOKEN} and ${PAGE_TOKEN}` }] });
	const run = await load(t, graph.url);
	// The default project, shop, has the Instagram side, so the Page was read and its own access_token is masked too.
	const { out } = await run(undefined, "posts");
	assert.ok(!out.includes(TOKEN) && !out.includes(PAGE_TOKEN), `a token appears in: ${out}`);
	assert.match(out, /see \[token\] and \[token\]/);
	assert.ok(!out.includes("access_token") && !out.includes("after="), `paging leaked into: ${out}`);
	assert.deepEqual(graph.seen.map(({ path }) => path).filter((path) => path.endsWith("published_posts")), [`/v27.0/${PAGE.id}/published_posts`], "paging.next was not followed");
});

test("scheduled prints Facebook's scheduled posts with the UTC moment each goes live, and says when there is none", async (t) => {
	const graph = await fakeGraph(t, { scheduled: SCHEDULED });
	const run = await load(t, graph.url);
	assert.deepEqual(await run(undefined, "scheduled"), { code: 0, out: `facebook ${PAGE.id}_9 2026-12-31T00:00:00.000Z New year post`, err: "" });
	assert.deepEqual(graph.seen.map(({ path }) => path), [`/v27.0/${PAGE.id}/scheduled_posts`]);
	const empty = await load(t, (await fakeGraph(t)).url);
	assert.deepEqual(await empty(undefined, "scheduled"), { code: 0, out: "no scheduled posts", err: "" });
});

test("wrong usage prints the usage line and exits 2, before anything is asked of Meta", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	for (const args of [[], ["draft"], ["draft", "x"], ["drafts", "3"], ["posts", "--network", "x"], ["posts", "--limit", "0"], ["posts", "--limit", "101"], ["posts", "--limit", "ten"], ["posts", "--limit"], ["posts", "--limit", "-1"], ["posts", "--limit", "5", "--limit", "5"], ["status", "--network", "facebook"], ["scheduled", "--limit", "5"], ["draft", "new", "--text-file", "f"], ["publish"], ["publish", "3", "5"], ["schedule", "3"], ["unschedule", "--decision", "AC-D1"], ["delete", "facebook"]])
		assert.deepEqual(await run(undefined, ...args), { code: 2, out: "", err: USAGE }, args.join(" "));
	assert.deepEqual(graph.seen, [], "a refused call asks Meta nothing");
	// The usage names each verb and flag of entries 122 to 129 and 133, so a stale usage line fails here, not in a chat.
	for (const named of ["status", "posts", "scheduled", "stats", "ads status", "ads targeting interest|place <words>", "ads create <brief path>", "ads show <campaign>", "ads discard <campaign>", "ads start <campaign>", "ads report [<campaign>]", "ads pause|resume <campaign> <ad>", "ads budget <campaign> <ad set> <amount>", "ads end <campaign>", "ads add <campaign> <ad set> --name <n> --text-file <f> --picture <jpeg> --link <url>", "drafts", "draft new", "draft edit", "draft show", "draft drop", "publish", "schedule <n> --at <time>", "unschedule", "delete facebook|instagram <post id>", "--decision", "--networks", "--text-file", "--picture", "--alt", "--project", "[--ai]", "[--ai|--no-ai]", "draft new --kind reel --networks <nets> --video <mp4|mov> [--cover <jpeg>]", "draft edit <n> [--video <mp4|mov>] [--cover <jpeg>]"]) assert.ok(USAGE.includes(named), named);
});

test("the coordinator and a project's own agent read it, a role agent too; another project's agent is refused before Meta is asked", async (t) => {
	const graph = await fakeGraph(t, { scheduled: SCHEDULED });
	for (const [actor, project] of [[{ actor: "coordinator", on: [] }, "shop"], [{ actor: "agent:shop", on: [] }, "shop"], [{ actor: "agent:shop/marketing", on: [] }, "shop"], [undefined, undefined]] as const) {
		const run = await load(t, graph.url, { actor });
		assert.equal((await run(project, "scheduled")).code, 0, String(actor));
	}
	graph.seen.length = 0;
	const other = await load(t, graph.url, { actor: { actor: "agent:blog", on: [] } });
	assert.equal(await refusal(other("shop", "scheduled")), "the agent of project blog may not act on shop: a project's agent acts on its own project alone");
	assert.equal(await refusal(other(undefined, "scheduled")), "the agent of project blog may not act on shop: a project's agent acts on its own project alone");
	assert.deepEqual(graph.seen, [], "a refused call asks Meta nothing");
});

// AR0780: a project with its own agent (a `chat` in its `orchestration.project(...)`, so an `orchestration.sessions`
// entry names it) has its Meta accounts used by that agent alone; the coordinator is refused before anything is asked.
test("a project with its own agent is that agent's alone: the coordinator is refused for every verb before Meta is asked, the agents and the owner's shell still run it", async (t) => {
	const graph = await fakeGraph(t, { scheduled: SCHEDULED });
	const sessions = [
		{ name: "coordinator", folder: "agents" },
		{ name: "agent:shop", project: "shop", chat: { plugin: "telegram", place: "42" }, folder: "agents/shop" },
	];
	const coordinator = await load(t, graph.url, { actor: { actor: "coordinator", on: [] }, sessions });
	const refused = "project shop has its own agent; only agent:shop runs arthur meta for it";
	// A read, a draft verb and a write, with and without --project: the refusal comes before the verb acts.
	assert.equal(await refusal(coordinator("shop", "scheduled")), refused);
	assert.equal(await refusal(coordinator(undefined, "drafts")), refused);
	assert.equal(await refusal(coordinator("shop", "publish", "1")), refused);
	assert.deepEqual(graph.seen, [], "the fake Graph API saw no request");
	// The project's own agent and its role agents still run every command for it; site, without an agent, stays the coordinator's.
	for (const actor of ["agent:shop", "agent:shop/marketing"]) assert.equal((await (await load(t, graph.url, { actor: { actor, on: [] }, sessions }))("shop", "scheduled")).code, 0, actor);
	assert.equal((await coordinator("site", "scheduled")).code, 0, "a project without its own agent stays the coordinator's");
	assert.equal((await (await load(t, graph.url, { sessions }))("shop", "scheduled")).code, 0, "the owner's shell, outside every session");
	// Another project's agent is still refused with its own line, the own-agent one never reached.
	const other = await load(t, graph.url, { actor: { actor: "agent:blog", on: [] }, sessions });
	assert.equal(await refusal(other("shop", "scheduled")), "the agent of project blog may not act on shop: a project's agent acts on its own project alone");
	// A job never gets here: the CLI refuses a command registered without `inJob: true` before it runs (core's cli.ts).
	assert.equal(coordinator.command?.inJob, undefined);
});

test("a project without the piece is refused, naming its file", async (t) => {
	const run = await load(t, (await fakeGraph(t)).url);
	assert.equal(await refusal(run("blog", "status")), "project blog has no marketingMeta.project({ page, instagram? }) in its file: add it to projects/blog/project.config.ts");
});

test("an expired or invalidated token is one line naming the instance, the subcode and the renewal steps, the token never in it", async (t) => {
	for (const subcode of [463, 460, 458]) {
		const graph = await fakeGraph(t);
		graph.scripted.set("debug_token", graphError(401, 190, "Error validating access token: Session has expired", subcode));
		const run = await load(t, graph.url);
		assert.equal(
			await refusal(run(undefined, "status")),
			`instance (unnamed): the Page token in ARTHUR_MARKETING_META_TOKEN was refused (error 190/${subcode}) for the token's health: Error validating access token: Session has expired; renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md`,
		);
	}
});

test("a removed permission names the permission the call needs, for error 200 and error 10", async (t) => {
	const graph = await fakeGraph(t, { posts: POSTS, media: MEDIA });
	graph.scripted.set("published_posts", graphError(403, 200, "(#200) Permissions error"));
	const run = await load(t, graph.url);
	assert.equal(
		await refusal(run(undefined, "posts")),
		"instance (unnamed): may not read the posts of shop (error 200): (#200) Permissions error; the token lacks pages_read_engagement: grant it in Graph API Explorer, then renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md",
	);
	graph.scripted.delete("published_posts");
	graph.scripted.set("media", graphError(403, 10, "(#10) Permission denied"));
	assert.match(await refusal(run(undefined, "posts", "--network", "instagram")), /may not read the Instagram posts of shop \(error 10\): .*the token lacks instagram_basic/);
});

test("rate limiting is one line naming the wait of the X-Business-Use-Case-Usage header, or a few minutes without one", async (t) => {
	for (const code of [4, 17, 32, 613]) {
		const graph = await fakeGraph(t);
		graph.scripted.set("scheduled_posts", graphError(400, code, `(#${code}) Request limit reached`, undefined, usageHeader(19)));
		const run = await load(t, graph.url);
		assert.equal(
			await refusal(run(undefined, "scheduled")),
			`instance (unnamed): rate limited (error ${code}) for the scheduled posts of shop: wait about 19 minutes (estimated_time_to_regain_access), then try again: (#${code}) Request limit reached`,
		);
	}
	const bare = await fakeGraph(t);
	bare.scripted.set("scheduled_posts", graphError(400, 32, "(#32) Page request limit reached"));
	const run = await load(t, bare.url);
	assert.match(await refusal(run(undefined, "scheduled")), /rate limited \(error 32\) for the scheduled posts of shop: wait a few minutes, then try again/);
});

test("a redirect is never followed and an answer that is not JSON is refused, each in one line", async (t) => {
	const graph = await fakeGraph(t);
	graph.scripted.set("scheduled_posts", { redirect: "http://127.0.0.1:9/elsewhere" });
	const run = await load(t, graph.url);
	assert.match(await refusal(run(undefined, "scheduled")), /answered the scheduled posts of shop with a redirect, which is not followed: the token goes only to the configured url/);
	assert.deepEqual(graph.seen.map(({ path }) => path), [`/v27.0/${PAGE.id}/scheduled_posts`], "the redirect's target was not asked");
	graph.scripted.set("scheduled_posts", "not-json");
	assert.match(await refusal(run(undefined, "scheduled")), /the answer for the scheduled posts of shop is not JSON/);
});

test("an empty error message falls back to the HTTP reason, only 200 to 299 read as a permission, a strange wait stays a few minutes, a numeric field still prints", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	graph.scripted.set("scheduled_posts", graphError(400, 1, "", undefined, undefined, {}));
	assert.match(await refusal(run(undefined, "scheduled")), /^instance \(unnamed\): error 1 for the scheduled posts of shop: Bad Request$/);
	// Error 300 is no permission code: the line stays the plain one.
	graph.scripted.set("scheduled_posts", graphError(400, 300, "(#300) Not a permission error", undefined, undefined, {}));
	assert.match(await refusal(run(undefined, "scheduled")), /^instance \(unnamed\): error 300 for the scheduled posts of shop: \(#300\) Not a permission error$/);
	// A wait that is no number, "19" as text too, is never printed as one.
	graph.scripted.set("scheduled_posts", graphError(400, 4, "(#4) Limit reached", undefined, { "x-business-use-case-usage": JSON.stringify({ p: [{ estimated_time_to_regain_access: "19" }] }) }));
	assert.match(await refusal(run(undefined, "scheduled")), /wait a few minutes, then try again/);
	// Meta's text is cut so the line after the instance holds 300 characters at most.
	graph.scripted.set("scheduled_posts", graphError(400, 1, "x".repeat(400)));
	const cut = await refusal(run(undefined, "scheduled"));
	assert.equal(cut, `instance (unnamed): ${`error 1 for the scheduled posts of shop: ${"x".repeat(400)}`.slice(0, 300)}`);
	// A field Meta sends as a number prints as its digits, not unknown.
	graph.scripted.set("scheduled_posts", { status: 200, body: { data: [{ id: 9, message: "x", scheduled_publish_time: 1798675200 }], paging: { cursors: { before: "b", after: "a" } } } });
	assert.deepEqual(await run(undefined, "scheduled"), { code: 0, out: "facebook 9 2026-12-31T00:00:00.000Z x", err: "" });
});

test("a Page with no linked Instagram account while the piece names one, or linked to another, is refused at use", async (t) => {
	const bare = await fakeGraph(t, { page: { id: PAGE.id, name: PAGE.name } });
	const run = await load(t, bare.url);
	assert.equal(
		await refusal(run(undefined, "status")),
		`instance (unnamed): Page ${PAGE.id} has no linked Instagram account, but shop's marketingMeta.project(...) names ${IG}; link the account in the Page's settings`,
	);
	const other = await fakeGraph(t, { page: { ...PAGE, instagram: { id: "17841400000000099", username: "other" } } });
	const linked = await load(t, other.url);
	assert.equal(
		await refusal(linked(undefined, "posts")),
		`instance (unnamed): Page ${PAGE.id} is linked to Instagram account 17841400000000099, not ${IG}, which shop's marketingMeta.project(...) names`,
	);
	assert.ok(!other.seen.some(({ path }) => path.includes(IG)), "nothing of Instagram was asked");
});

test("a named instance's project talks with that instance's own token", async (t) => {
	const client = await fakeGraph(t, { scheduled: SCHEDULED, key: `${TOKEN}client` });
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }, { name: "client", tokenEnv: "ARTHUR_MARKETING_META_CLIENT_TOKEN" }], apiUrl: client.url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: { ...ENV, ARTHUR_MARKETING_META_CLIENT_TOKEN: `${TOKEN}client` } });
	fake.provide("projects", () => [{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ instance: "client", page: PAGE.id }) }]);
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	const log = t.mock.method(console, "log", () => {});
	assert.equal(await command?.run({ args: ["scheduled"], project: undefined }), 0);
	log.mock.restore();
	assert.deepEqual(client.seen.map(({ auth }) => auth), [`Bearer ${TOKEN}client`]);
});

// F3 of AR0774: fail() once masked only the instance token, so a Meta error text echoing the Page's own access_token
// (which readPage's answer carried) would have reached the thrown line.
test("a Meta error echoing the Page's own access_token prints it [token] once a read of the Page carried it", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	assert.equal((await run("shop", "status")).code, 0, "the Page was read: the client holds its access_token");
	graph.scripted.set("instagram", graphError(400, 368, `blocked; the token ${PAGE_TOKEN} came back in the text`));
	const line = await refusal(run("shop", "status"));
	assert.ok(line.includes("[token] came back"), line);
	// AR0853: a control character inside it hides it from a mask applied before the character is dropped; the cut comes last.
	const split = `${PAGE_TOKEN.slice(0, 4)}\u0001${PAGE_TOKEN.slice(4, 8)}\u009b${PAGE_TOKEN.slice(8)}`;
	const before = `instance (unnamed): error 368 for the Instagram account of shop: `;
	for (const filler of ["", `${"x".repeat(290 - before.length + "instance (unnamed): ".length)} `]) {
		graph.scripted.set("instagram", graphError(400, 368, `${filler}${split}`));
		const line = `error 368 for the Instagram account of shop: ${filler}[token]: A title: A message`;
		assert.equal(await refusal(run("shop", "status")), `instance (unnamed): ${line.slice(0, 300)}`);
	}
});

// AR0870: a newline or a tab became a space in a failing line, and a zero-width space stayed, so the token showed almost whole.
test("a token split by a newline, a tab or a zero-width space is masked in a failing line and before a post's first line is cut", async (t) => {
	const graph = await fakeGraph(t);
	const run = await load(t, graph.url);
	for (const gap of ["\n", "\r\n", "\t", "\u200b"]) {
		const echoed = `${TOKEN.slice(0, 20)}${gap}${TOKEN.slice(20)}`;
		graph.scripted.set("scheduled_posts", graphError(400, 368, `${echoed} came back`, undefined, undefined, {}));
		assert.equal(await refusal(run(undefined, "scheduled")), "instance (unnamed): error 368 for the scheduled posts of shop: [token] came back", JSON.stringify(gap));
		graph.scripted.set("published_posts", { status: 200, body: { data: [{ ...POSTS[1], message: `${echoed} rest\nsecond line` }] } });
		const { out } = await run(undefined, "posts", "--network", "facebook");
		assert.ok(out.endsWith(" [token] rest"), out);
	}
	// A link is not cut at a line's end: the printed line's own mask sees past the zero-width space.
	graph.scripted.set("published_posts", { status: 200, body: { data: [{ ...POSTS[0], permalink_url: `https://www.facebook.com/${TOKEN.slice(0, 20)}\u200b${TOKEN.slice(20)}` }] } });
	assert.match((await run(undefined, "posts", "--network", "facebook")).out, / https:\/\/www\.facebook\.com\/\[token\]$/);
});

// A token is any printable ASCII, and the mask makes a regex of it.
test("a token holding every character a regex reads is masked whole, as written", () => {
	const token = Array.from({ length: 94 }, (_, at) => String.fromCharCode(33 + at)).join("");
	assert.equal(mask([token], `said ${token} twice ${token}`), "said [token] twice [token]");
	// One at a time, beside text a regex that read the character would take for the token.
	for (const char of "\\^$.*+?()[]{}|/") assert.equal(mask([`a${char}b`], `ab axb a${char}b`), "ab axb [token]", char);
});
