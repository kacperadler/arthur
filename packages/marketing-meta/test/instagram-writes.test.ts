import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import type { Draft } from "../src/drafts.ts";
import { slotSweeper } from "../src/instagram-slots.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { CONTAINER, fakeGraph, graphError, IMAGES, MEDIA, PAGE, PAGE_TOKEN, PHOTO, split, TOKEN } from "./fake-graph.ts";

// Instagram's publish, schedule, unschedule and delete (spec/roadmap.md, entry 124) on the fake host and its clock,
// against the fake Graph API: the picture goes up as an unpublished temporary Page photo whose Meta URL the container
// reads, and `arthur run`'s timer publishes a kept slot when due. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const IG = PAGE.instagram?.id ?? "";
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);
const LINK = `https://www.instagram.com/p/C${MEDIA.slice(-6)}/`;
const WIDE = IMAGES[1]?.source ?? "";
const SLOT = "2026-12-20T17:00Z";
// `plain` has a Facebook Page alone.
const PROJECTS = [
	{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id, instagram: IG }) },
	{ name: "plain", prefix: "PL", pieces: marketingMeta.project({ page: PAGE.id }) },
];

// The plugin on a fake host at 2026-12-14T12:00:00Z; `gate.why` is what the fake `decision.owner` answers, `gate.then`
// runs as it answers (another process acting at that moment), `uses` what it was asked. `sweep` is one sweep of the
// Instagram slots, as `arthur run` makes each minute; `told` the coordinator messages and notices it emitted.
async function load(t: TestContext, url: string) {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV, now: new Date("2026-12-14T12:00:00Z") });
	fake.provide("projects", () => PROJECTS);
	const gate = { why: "", then: () => {} };
	const uses: unknown[] = [];
	fake.provide("decision.owner", (use: unknown) => {
		uses.push(use);
		gate.then();
		return gate.why;
	});
	await fake.setup(plugin);
	t.after(() => plugin.stop?.());
	const command = fake.commands.find((each) => each.name === "meta");
	const fixtures = temporaryFolder();
	let wrote = 0;
	const runIn = async (project: string, ...args: string[]) => {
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
	const path = (n: string, project = "shop") => join(fake.host.folder, "drafts", project, n, "draft.json");
	const draft = (n: string, project = "shop") => JSON.parse(readFileSync(path(n, project), "utf8")) as Draft;
	const instance = { name: undefined, label: "(unnamed)", tokenEnv: "ARTHUR_MARKETING_META_TOKEN", base: url, uploads: { origin: "http://127.0.0.1:9", version: "v27.0" }, token: TOKEN, hide: [TOKEN] };
	return {
		plugin,
		fake,
		gate,
		uses,
		folder: fake.host.folder,
		run: (...args: string[]) => runIn("shop", ...args),
		runIn,
		setNow: fake.setNow,
		sweep: slotSweeper(fake.host, [{ name: "shop", instance, piece: { page: PAGE.id, instagram: IG } }]),
		told: () => fake.emitted.filter((event) => event.name === "coordinator-message" || event.name === "notice").map((event) => [event.name, event.data]),
		file(bytes: string | Buffer): string {
			const at = join(fixtures, `fixture-${++wrote}`);
			writeFileSync(at, bytes);
			return at;
		},
		instagram: (n: string, project = "shop") => draft(n, project).states.instagram,
		facebook: (n: string) => draft(n).states.facebook,
		// A hand edit of draft.json: `change` gets the draft as written.
		edit(n: string, change: (kept: Draft) => object, project = "shop") {
			writeFileSync(path(n, project), JSON.stringify(change(draft(n, project))));
		},
	};
}

async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	for (const secret of [TOKEN, PAGE_TOKEN, WIDE]) assert.ok(!error.message.includes(secret), `a secret appears in: ${error.message}`);
	return error.message;
}

const paths = (seen: readonly { readonly method: string; readonly path: string }[]) => seen.map((each) => `${each.method} ${each.path.replace("/v27.0/", "")}`);

test("publish of an Instagram draft: the temporary photo's widest Meta URL goes into the container with the caption and the alt text, read until FINISHED, then published", async (t) => {
	const graph = await fakeGraph(t);
	const { run, gate, uses, file, instagram } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Winter sale\n#scarves"), "--picture", file(JPEG), "--alt", "A red scarf on snow");
	const hash = /key: ([0-9a-f]{12})/.exec((await run("draft", "show", "1")).out)?.[1];
	graph.seen.length = 0;
	const bare = await run("publish", "1");
	assert.deepEqual([bare.code, bare.out.split("\n")[1]], [1, `arthur decision ask --kind outside --what 'meta publish shop/1 ${hash}' --question '<what he decides>' --option '<the approval>' --project shop`]);
	assert.deepEqual([graph.seen, uses], [[], []], "nothing sent without a decision");
	// decision.owner's refusal (another key, option 2, used already) is the command's own, and nothing reaches Meta.
	for (const why of ["SH-D1 picked option 2 (Not yet); ask the owner again", "SH-D1 was used already (meta publish shop/1); ask the owner again"]) {
		gate.why = why;
		assert.equal(await refusal(run("publish", "1", "--decision", "SH-D1")), why);
		assert.equal(await refusal(run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1")), why);
	}
	assert.deepEqual([graph.seen, instagram("1")], [[], { state: "draft" }], "a refused decision sends nothing and keeps no slot");
	gate.why = "";
	uses.length = 0;
	assert.deepEqual(await run("publish", "1", "--decision", "SH-D1"), { code: 0, out: `instagram: published ${MEDIA} ${LINK}`, err: "" });
	assert.deepEqual(paths(graph.seen), [`GET ${PAGE.id}`, `GET ${IG}/content_publishing_limit`, `POST ${PAGE.id}/photos`, `GET ${PHOTO}`, `POST ${IG}/media`, `GET ${CONTAINER}`, `POST ${IG}/media_publish`, `GET ${MEDIA}`]);
	const [, , photo, , container, , publish] = graph.seen;
	assert.deepEqual([photo?.fields, photo?.files], [{ published: "false", temporary: "true" }, { source: JPEG }], "an unpublished temporary photo, never a Page post");
	// multipart/form-data normalizes a value's newlines to CRLF on the wire, as for Facebook.
	assert.deepEqual(container?.fields, { image_url: WIDE, caption: "Winter sale\r\n#scarves", alt_text: "A red scarf on snow" }, "the widest image, the caption, the alt text");
	assert.deepEqual(publish?.fields, { creation_id: CONTAINER });
	assert.deepEqual(instagram("1"), { state: "published", id: MEDIA, link: LINK });
	// A draft without --alt sends no alt_text.
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Hats"), "--picture", file(JPEG));
	graph.seen.length = 0;
	assert.equal((await run("publish", "2", "--decision", "SH-D2")).code, 0);
	assert.deepEqual(graph.seen.find((each) => each.path.endsWith(`${IG}/media`))?.fields, { image_url: WIDE, caption: "Hats" });
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D3")), `draft shop/1 is published on instagram (${MEDIA}): delete it, or make a new draft`);
});

test("refused before the decision and any request: no picture, one over 8 MB, a caption over 2200 characters, 30 hashtags or 20 @tags, a project without instagram", async (t) => {
	const graph = await fakeGraph(t);
	const { run, runIn, uses, file, folder, edit } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Words alone"));
	await run("draft", "new", "--networks", "facebook,instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	graph.seen.length = 0;
	const none = "draft shop/1 has no picture, which an Instagram post needs: arthur meta draft edit 1 --picture <jpeg>";
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D1")), none);
	assert.equal(await refusal(run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1")), none);
	// Hand edits after draft new: the picture swapped for a bigger one, the caption rewritten.
	const picture = join(folder, "drafts", "shop", "2", "picture.jpg");
	writeFileSync(picture, Buffer.concat([JPEG, Buffer.alloc(8 * 1024 * 1024 + 1 - JPEG.length)]));
	assert.equal(await refusal(run("publish", "2", "--decision", "SH-D1")), "the picture is 8.0 MB; at most 8 MB for Instagram");
	writeFileSync(picture, Buffer.concat([JPEG, Buffer.alloc(8 * 1024 * 1024 - JPEG.length)]));
	assert.equal((await run("publish", "2")).code, 1, "8 MB exactly passes the checks, to the ask line");
	for (const [text, why] of [
		["é".repeat(2201), "the text is 2201 characters; at most 2200"],
		["#a ".repeat(31), "the text has 31 hashtags; at most 30"],
		["@a ".repeat(21), "the text has 21 @tags; at most 20"],
	]) {
		edit("2", (kept) => ({ ...kept, text }));
		assert.equal(await refusal(run("publish", "2", "--decision", "SH-D1")), why);
	}
	edit("2", (kept) => ({ ...kept, text: `${"é".repeat(2200)}${" #a".repeat(30)}`.slice(0, 2200) }));
	assert.equal((await run("publish", "2")).code, 1, "2200 characters pass");
	// A piece without instagram (removed after the draft was made): its Facebook Page alone.
	await runIn("plain", "draft", "new", "--networks", "facebook", "--text-file", file("Page only"), "--picture", file(JPEG));
	edit("1", (kept) => ({ ...kept, networks: ["facebook", "instagram"], states: { facebook: { state: "draft" }, instagram: { state: "draft" } } }), "plain");
	assert.equal(await refusal(runIn("plain", "publish", "1", "--decision", "PL-D1")), "project plain names no instagram in its marketingMeta.project(...); its Facebook Page alone");
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
});

test("a container in ERROR or EXPIRED, or still IN_PROGRESS after 10 reads, is recorded failed and never published; IN_PROGRESS then FINISHED publishes", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, instagram } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	const container = (status_code: string, status: string) => ({ status: 200, body: { status_code, status, id: CONTAINER } });
	for (const [code, status] of [["ERROR", "2207026"], ["EXPIRED", "expired"]] as const) {
		graph.scripted.set("container", container(code, status));
		graph.seen.length = 0;
		const line = `instance (unnamed): the Instagram container ${CONTAINER} of shop/1 is ${code} (${status})`;
		assert.equal(await refusal(run("publish", "1", "--decision", "SH-D1")), `${line}; instagram recorded failed on draft shop/1: it goes out again only on a new yes`);
		assert.deepEqual(instagram("1"), { state: "failed", line });
		assert.ok(!paths(graph.seen).includes(`POST ${IG}/media_publish`), "never published");
	}
	graph.scripted.set("container", container("IN_PROGRESS", "in progress"));
	graph.seen.length = 0;
	const line = `instance (unnamed): the Instagram container ${CONTAINER} of shop/1 is IN_PROGRESS (in progress) after 10 reads, 1 s apart`;
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D2")), `${line}; instagram recorded failed on draft shop/1: it goes out again only on a new yes`);
	assert.equal(paths(graph.seen).filter((each) => each === `GET ${CONTAINER}`).length, 10, "read 10 times, no more");
	assert.ok(!paths(graph.seen).includes(`POST ${IG}/media_publish`));
	const slow = await fakeGraph(t, { statuses: ["IN_PROGRESS", "FINISHED"] });
	const later = await load(t, slow.url);
	await later.run("draft", "new", "--networks", "instagram", "--text-file", later.file("Sale"), "--picture", later.file(JPEG));
	assert.deepEqual(await later.run("publish", "1", "--decision", "SH-D1"), { code: 0, out: `instagram: published ${MEDIA} ${LINK}`, err: "" });
	assert.equal(paths(slow.seen).filter((each) => each === `GET ${CONTAINER}`).length, 2);
});

test("the publishing limit is read first: 100 of 100 posts in 24 hours is a failure before anything goes up; 99 publishes", async (t) => {
	const full = await fakeGraph(t, { quotaUsed: 100 });
	const { run, file, instagram } = await load(t, full.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	full.seen.length = 0;
	const line = `instance (unnamed): Instagram account ${IG} published 100 of its 100 posts in 24 hours, Meta's limit, so the Instagram post of shop/1 waits for a new yes once one leaves the window`;
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D1")), `${line}; instagram recorded failed on draft shop/1: it goes out again only on a new yes`);
	assert.deepEqual(paths(full.seen), [`GET ${PAGE.id}`, `GET ${IG}/content_publishing_limit`], "nothing goes up");
	assert.deepEqual(instagram("1"), { state: "failed", line });
	const room = await fakeGraph(t, { quotaUsed: 99 });
	const next = await load(t, room.url);
	await next.run("draft", "new", "--networks", "instagram", "--text-file", next.file("Sale"), "--picture", next.file(JPEG));
	assert.equal((await next.run("publish", "1", "--decision", "SH-D1")).code, 0);
});

test("Facebook published but Instagram refused: each network keeps its state, and a new yes publishes only Instagram", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, instagram, facebook } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook,instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	graph.scripted.set("container-create", graphError(400, 9004, "The media could not be fetched from this uri", undefined, undefined, {}));
	const line = "instance (unnamed): error 9004 for the Instagram container of shop/1: The media could not be fetched from this uri";
	assert.deepEqual(await run("publish", "1", "--decision", "SH-D1"), {
		code: 1,
		out: `facebook: published ${PAGE.id}_${PHOTO} https://www.facebook.com/${PAGE.id}_${PHOTO}\n${line}; instagram recorded failed on draft shop/1: it goes out again only on a new yes`,
		err: "",
	});
	assert.deepEqual([facebook("1")?.state, instagram("1")], ["published", { state: "failed", line }]);
	graph.scripted.delete("container-create");
	graph.seen.length = 0;
	assert.deepEqual(await run("publish", "1", "--decision", "SH-D2"), { code: 0, out: `instagram: published ${MEDIA} ${LINK}`, err: "" });
	const photos = graph.seen.filter((each) => each.path.endsWith(`${PAGE.id}/photos`));
	assert.deepEqual(photos.map((each) => each.fields), [{ published: "false", temporary: "true" }], "no second Facebook post: only the temporary photo");
	assert.deepEqual([facebook("1")?.state, instagram("1")?.state], ["published", "published"]);
});

test("media_publish Meta never answered is recorded unknown; a container that never came back is failed, as nothing is on Instagram", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, instagram } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	graph.scripted.set("container-create", "not-json");
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D1")), "instance (unnamed): the answer for the Instagram container of shop/1 is not JSON; instagram recorded failed on draft shop/1: it goes out again only on a new yes");
	graph.scripted.delete("container-create");
	graph.scripted.set("media-publish", "not-json");
	assert.equal(
		await refusal(run("publish", "1", "--decision", "SH-D2")),
		"instance (unnamed): the answer for the Instagram post of shop/1 is not JSON; instagram recorded unknown on draft shop/1: nothing retries on its own; check arthur meta posts before asking again",
	);
	assert.equal(instagram("1")?.state, "unknown");
	// A permalink that cannot be read leaves the post published, without a link.
	graph.scripted.delete("media-publish");
	graph.scripted.set("media-node", graphError(500, 2, "Service temporarily unavailable"));
	assert.deepEqual(await run("publish", "1", "--decision", "SH-D3"), { code: 0, out: `instagram: published ${MEDIA}`, err: "" });
	assert.deepEqual(instagram("1"), { state: "published", id: MEDIA });
});

test("the temporary photo's URL and the tokens are never printed, kept or told: Meta's text echoing them shows [token]", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder, sweep, setNow, told } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	graph.scripted.set("container-create", graphError(400, 100, `Invalid parameter image_url ${WIDE} for ${TOKEN} and ${PAGE_TOKEN}`));
	const said = await refusal(run("publish", "1", "--decision", "SH-D1"));
	assert.match(said, /Invalid parameter image_url \[token\] for \[token\] and \[token\]/);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Hats"), "--picture", file(JPEG));
	await run("schedule", "2", "--at", "2026-12-20T17:00", "--decision", "SH-D2");
	setNow(new Date("2026-12-20T17:00:00Z"));
	await sweep();
	const [[, message]] = told() as [[string, { text: string }]];
	assert.match(message.text, /Invalid parameter image_url \[token\]/);
	const kept = readFileSync(join(folder, "drafts", "shop", "1", "draft.json"), "utf8") + readFileSync(join(folder, "drafts", "shop", "2", "draft.json"), "utf8");
	for (const secret of [WIDE, TOKEN, PAGE_TOKEN]) assert.ok(!kept.includes(secret) && !JSON.stringify(told()).includes(secret), "no draft and no message holds it");
});

test("a container's status_code or status echoing a token, control characters splitting it, shows [token] in the thrown line (AR0870)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, instagram } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	for (const [status_code, status, said] of [["ERROR", `${split(TOKEN)} ${split(PAGE_TOKEN)}`, "ERROR ([token] [token])"], [split(PAGE_TOKEN), "expired", "[token] (expired)"]] as const) {
		graph.scripted.set("container", { status: 200, body: { status_code, status, id: CONTAINER } });
		const line = `instance (unnamed): the Instagram container ${CONTAINER} of shop/1 is ${said}`;
		assert.equal(await refusal(run("publish", "1", "--decision", "SH-D1")), `${line}; instagram recorded failed on draft shop/1: it goes out again only on a new yes`);
		assert.deepEqual(instagram("1"), { state: "failed", line });
	}
});

test("a scheduled post whose container fails echoing a token holds none in its draft, its notice or its log line (AR0870)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, sweep, setNow, told, instagram } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Hats"), "--picture", file(JPEG));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	setNow(new Date("2026-12-20T17:00:00Z"));
	graph.scripted.set("container", { status: 200, body: { status_code: "ERROR", status: `${split(TOKEN)} ${split(PAGE_TOKEN)}`, id: CONTAINER } });
	const logged = t.mock.method(console, "error", () => {});
	await sweep();
	const line = `instance (unnamed): the Instagram container ${CONTAINER} of shop/1 is ERROR ([token] [token])`;
	assert.deepEqual(instagram("1"), { state: "failed", at: SLOT, line });
	const said = `marketing-meta: draft shop/1's Instagram slot ${SLOT} failed: ${line}; it goes out again only on a new yes`;
	assert.deepEqual(told(), [["coordinator-message", { text: said, project: "shop" }], ["notice", { text: said }]]);
	assert.equal(logged.mock.callCount(), 0);
});

test("a published post's id and permalink echoing a token are kept, told and printed as [token] (AR0870)", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, sweep, setNow, told, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	graph.scripted.set("media-publish", { status: 200, body: { id: split(TOKEN) } });
	assert.deepEqual(await run("publish", "1", "--decision", "SH-D1"), { code: 0, out: "instagram: published [token]", err: "" });
	assert.deepEqual(instagram("1"), { state: "published", id: "[token]" });
	graph.scripted.delete("media-publish");
	graph.scripted.set("media-node", { status: 200, body: { owner: { id: IG }, permalink: `https://www.instagram.com/p/${split(TOKEN)}/`, id: MEDIA } });
	await run("schedule", "2", "--at", "2026-12-20T17:00", "--decision", "SH-D2");
	setNow(new Date("2026-12-20T17:00:00Z"));
	await sweep();
	const link = "https://www.instagram.com/p/[token]/";
	assert.deepEqual(instagram("2"), { state: "published", id: MEDIA, link });
	assert.deepEqual(told(), [["coordinator-message", { text: `marketing-meta: draft shop/2's Instagram slot ${SLOT} is published: ${link}`, project: "shop" }]]);
});

test("delete instagram <media id> needs the owner's key, reads the post's owner, deletes only the project account's post and frees its draft", async (t) => {
	const other = "17999999999999999";
	const graph = await fakeGraph(t, { others: [other] });
	const { run, runIn, gate, uses, file, instagram } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	await run("publish", "1", "--decision", "SH-D1");
	graph.seen.length = 0;
	uses.length = 0;
	const bare = await run("delete", "instagram", MEDIA);
	assert.deepEqual([bare.code, bare.out.split("\n")[1]], [1, `arthur decision ask --kind outside --what 'meta delete shop/instagram/${MEDIA}' --question '<what he decides>' --option '<the approval>' --project shop`]);
	assert.deepEqual([graph.seen, uses], [[], []]);
	gate.why = "SH-D1 was used already (meta publish shop/1); ask the owner again";
	assert.equal(await refusal(run("delete", "instagram", MEDIA, "--decision", "SH-D1")), gate.why);
	assert.deepEqual(graph.seen, [], "a refused decision deletes nothing");
	gate.why = "";
	uses.length = 0;
	assert.deepEqual(await run("delete", "instagram", MEDIA, "--decision", "SH-D2"), { code: 0, out: `instagram ${MEDIA} deleted`, err: "" });
	assert.deepEqual(uses, [{ id: "SH-D2", what: `meta delete shop/instagram/${MEDIA}`, kind: "outside", use: `meta delete shop/instagram/${MEDIA}`, project: "shop" }]);
	assert.deepEqual(paths(graph.seen), [`GET ${MEDIA}`, `DELETE ${MEDIA}`]);
	assert.deepEqual(instagram("1"), { state: "draft" }, "the draft that published it starts over");
	graph.seen.length = 0;
	assert.equal(await refusal(run("delete", "instagram", other, "--decision", "SH-D3")), `${other} is not a post of project shop's Instagram account (${IG}); arthur meta posts --network instagram lists them`);
	assert.deepEqual(paths(graph.seen), [`GET ${other}`], "never deleted");
	graph.seen.length = 0;
	uses.length = 0;
	for (const id of ["abc", `${PAGE.id}_1`, "9".repeat(31), ""])
		assert.equal(await refusal(run("delete", "instagram", id, "--decision", "SH-D4")), `${id} is not an Instagram post id (1 to 30 digits); arthur meta posts --network instagram lists them`);
	assert.equal(await refusal(runIn("plain", "delete", "instagram", MEDIA, "--decision", "PL-D1")), "project plain names no instagram in its marketingMeta.project(...); its Facebook Page alone");
	assert.deepEqual([graph.seen, uses], [[], []], "refused before Meta and before the decision");
	// A Page alone still deletes on Facebook: only Instagram needs the account.
	assert.deepEqual(await runIn("plain", "delete", "facebook", `${PAGE.id}_8`, "--decision", "PL-D2"), { code: 0, out: `facebook ${PAGE.id}_8 deleted`, err: "" });
	graph.seen.length = 0;
	// 30 digits is an id: asked of Meta, which knows no such post.
	assert.match(await refusal(run("delete", "instagram", "9".repeat(30), "--decision", "SH-D5")), /error 803 for the Instagram post 9{30} of shop/);
	graph.scripted.set("media-delete", graphError(403, 200, "Permissions error"));
	assert.match(await refusal(run("delete", "instagram", MEDIA, "--decision", "SH-D6")), /may not write the Instagram post .* the token lacks instagram_manage_contents/);
});

test("schedule keeps Instagram's slot in the draft with its key, sends nothing for it, lists it in scheduled, and unschedule drops it", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, instagram, facebook } = await load(t, graph.url);
	await run("draft", "new", "--networks", "facebook,instagram", "--text-file", file("Winter sale\nsecond line"), "--picture", file(JPEG));
	const asked = (await run("schedule", "1", "--at", "2026-12-20T17:00")).out.split("\n")[1] ?? "";
	const hash = new RegExp(`'meta schedule shop/1 ${SLOT} ([0-9a-f]{12})'`).exec(asked)?.[1];
	graph.seen.length = 0;
	assert.deepEqual(await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1"), {
		code: 0,
		out: `facebook: scheduled ${PAGE.id}_${PHOTO} for ${SLOT}\ninstagram: scheduled for ${SLOT}; arthur run publishes it then`,
		err: "",
	});
	assert.deepEqual(paths(graph.seen), [`POST ${PAGE.id}/photos`], "Facebook's scheduled post alone; Instagram waits for its slot");
	assert.deepEqual(instagram("1"), { state: "scheduled", at: SLOT, key: hash });
	assert.equal((await run("scheduled")).out, `instagram shop/1 ${SLOT} Winter sale`);
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D2")), `draft shop/1 is scheduled on facebook (${PAGE.id}_${PHOTO}): unschedule it first`);
	const back = await run("unschedule", "1", "--decision", "SH-D3");
	assert.deepEqual(back, { code: 0, out: `facebook: unscheduled ${PAGE.id}_${PHOTO}; instagram: unscheduled the slot ${SLOT}; draft shop/1 is a draft again`, err: "" });
	assert.deepEqual([facebook("1"), instagram("1")], [{ state: "draft" }, { state: "draft" }]);
	assert.equal((await run("scheduled")).out, "no scheduled posts");
	// An Instagram draft alone: its unschedule key names no post, and nothing is sent.
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Hats"), "--picture", file(JPEG));
	await run("schedule", "2", "--at", "2026-12-20T17:00", "--decision", "SH-D4");
	assert.equal(await refusal(run("schedule", "2", "--at", "2026-12-21T17:00", "--decision", "SH-D5")), `draft shop/2 is scheduled on instagram (${SLOT}): unschedule it first`);
	const key = /--what '([^']+)'/.exec((await run("unschedule", "2")).out)?.[1];
	assert.match(key ?? "", /^meta unschedule shop\/2 [0-9a-f]{12}$/);
	graph.seen.length = 0;
	assert.deepEqual(await run("unschedule", "2", "--decision", "SH-D6"), { code: 0, out: `instagram: unscheduled the slot ${SLOT}; draft shop/2 is a draft again`, err: "" });
	assert.deepEqual(graph.seen, []);
	assert.equal(await refusal(run("unschedule", "2", "--decision", "SH-D7")), "draft shop/2 is draft on instagram, not scheduled: nothing to unschedule");
});

test("an unschedule racing the timer: a slot publishing now is refused before the decision, and a sweep while the yes is checked leaves the slot to the unschedule", async (t) => {
	const graph = await fakeGraph(t);
	const { run, gate, uses, file, sweep, setNow, told, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	setNow(new Date("2026-12-20T17:00:00Z"));
	const { promise, resolve: answer } = Promise.withResolvers<void>();
	graph.scripted.set("page", { after: () => promise });
	graph.seen.length = 0;
	const swept = sweep();
	await until("the slot's first request", () => graph.seen.length > 0);
	uses.length = 0;
	const busy = `draft shop/1 is publishing on instagram now, its slot ${SLOT}: arthur meta drafts shows how it ended`;
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D2")), busy);
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D2")), busy);
	assert.deepEqual(uses, [], "refused before the decision");
	answer();
	await swept;
	assert.equal(instagram("1")?.state, "published");
	graph.scripted.delete("page");
	// The timer comes by in the moment between the check and the write: it leaves the draft to the unschedule, and logs nothing.
	setNow(new Date("2026-12-14T12:00:00Z"));
	await run("schedule", "2", "--at", "2026-12-20T17:00", "--decision", "SH-D3");
	setNow(new Date("2026-12-20T17:00:00Z"));
	graph.seen.length = 0;
	const before = told().length;
	let late: Promise<void> | undefined;
	gate.then = () => void (late = sweep());
	assert.deepEqual(await run("unschedule", "2", "--decision", "SH-D4"), { code: 0, out: `instagram: unscheduled the slot ${SLOT}; draft shop/2 is a draft again`, err: "" });
	await late;
	assert.deepEqual([instagram("2"), graph.seen, told().length], [{ state: "draft" }, [], before], "nothing sent, nothing told");
});

test("the timer publishes a due slot and tells the project's agent its link; before its time nothing happens, and 30 minutes late is still on time", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, sweep, setNow, told, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	await run("schedule", "2", "--at", "2026-12-20T17:01", "--decision", "SH-D2");
	graph.seen.length = 0;
	setNow(new Date("2026-12-20T16:59:59.999Z"));
	await sweep();
	assert.deepEqual([graph.seen, told(), instagram("1")?.state], [[], [], "scheduled"], "a moment early: nothing");
	setNow(new Date("2026-12-20T17:00:00Z"));
	await sweep();
	assert.deepEqual(instagram("1"), { state: "published", id: MEDIA, link: LINK });
	assert.deepEqual(told(), [["coordinator-message", { text: `marketing-meta: draft shop/1's Instagram slot ${SLOT} is published: ${LINK}`, project: "shop" }]], "the agent hears; the owner is not bothered");
	assert.equal(instagram("2")?.state, "scheduled", "draft 2's slot waits for its minute");
	setNow(new Date("2026-12-20T17:31:00Z"));
	await sweep();
	assert.equal(instagram("2")?.state, "published", "30 minutes late exactly still goes");
	await sweep();
	assert.equal(paths(graph.seen).filter((each) => each === `POST ${IG}/media_publish`).length, 2, "a published slot is never sent again");
});

test("a slot more than 30 minutes late, as when Arthur was down, becomes missed without a request, tells the agent and the owner, and needs a new yes", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, sweep, setNow, told, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	await run("schedule", "2", "--at", "2026-12-15T09:00", "--decision", "SH-D2");
	graph.seen.length = 0;
	setNow(new Date("2026-12-20T17:30:00.001Z"));
	await sweep();
	assert.deepEqual([instagram("1"), instagram("2")], [
		{ state: "missed", at: SLOT, line: "more than 30 minutes late" },
		{ state: "missed", at: "2026-12-15T09:00Z", line: "more than 30 minutes late" },
	]);
	assert.deepEqual(graph.seen, [], "nothing sent");
	const said = `marketing-meta: draft shop/1's Instagram slot ${SLOT} was missed: more than 30 minutes late; publishing it now needs a new yes`;
	assert.deepEqual(told().slice(0, 2), [["coordinator-message", { text: said, project: "shop" }], ["notice", { text: said }]]);
	assert.equal((await run("scheduled")).out, "no scheduled posts");
	assert.deepEqual(await run("publish", "1", "--decision", "SH-D3"), { code: 0, out: `instagram: published ${MEDIA} ${LINK}`, err: "" });
});

test("a throttle on a due slot is tried again each minute, until its 30 minutes run out and it is missed", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, sweep, setNow, told, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	await run("schedule", "2", "--at", "2026-12-20T18:00", "--decision", "SH-D2");
	const key = instagram("1")?.key;
	const throttle = () => graph.scripted.set("container-create", graphError(400, 4, "Application request limit reached"));
	const line = (n: string) => `instance (unnamed): rate limited (error 4) for the Instagram container of shop/${n}: wait a few minutes, then try again: Application request limit reached`;
	throttle();
	for (const at of ["2026-12-20T17:00:00Z", "2026-12-20T17:01:00Z"]) {
		setNow(new Date(at));
		await sweep();
		assert.deepEqual(instagram("1"), { state: "scheduled", at: SLOT, key, line: line("1") }, at);
	}
	assert.deepEqual(told(), [], "a throttle tells no one yet");
	// The next minute without the throttle, it goes.
	graph.scripted.delete("container-create");
	setNow(new Date("2026-12-20T17:02:00Z"));
	await sweep();
	assert.equal(instagram("1")?.state, "published");
	// Throttled past its 30 minutes, draft 2's slot is missed.
	throttle();
	for (const at of ["2026-12-20T18:00:00Z", "2026-12-20T18:30:00Z"]) {
		setNow(new Date(at));
		await sweep();
		assert.equal(instagram("2")?.state, "scheduled", `${at}: still tried`);
	}
	setNow(new Date("2026-12-20T18:31:00Z"));
	await sweep();
	const missed = `more than 30 minutes late, ${line("2")}`;
	const said = `marketing-meta: draft shop/2's Instagram slot 2026-12-20T18:00Z was missed: ${missed}; publishing it now needs a new yes`;
	assert.deepEqual(instagram("2"), { state: "missed", at: "2026-12-20T18:00Z", line: missed });
	assert.deepEqual(told().slice(-2), [["coordinator-message", { text: said, project: "shop" }], ["notice", { text: said }]]);
});

test("a token that dies before a due slot, a container in ERROR and a publish Meta never answered end the slot failed or unknown, with a notice to the owner", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, sweep, setNow, told, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two", "Three"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	setNow(new Date("2026-12-20T17:00:00Z"));
	graph.scripted.set("page", graphError(401, 190, "Error validating access token: Session has expired", 463));
	await sweep();
	const dead = "instance (unnamed): the Page token in ARTHUR_MARKETING_META_TOKEN was refused (error 190/463) for the Page of shop: Error validating access token: Session has expired; renew it: steps 2 and 3 of packages/marketing-meta/docs/marketing-meta.md";
	assert.deepEqual(instagram("1"), { state: "failed", at: SLOT, line: dead });
	const said = `marketing-meta: draft shop/1's Instagram slot ${SLOT} failed: ${dead}; it goes out again only on a new yes`;
	assert.deepEqual(told(), [["coordinator-message", { text: said, project: "shop" }], ["notice", { text: said }]]);
	graph.scripted.delete("page");
	setNow(new Date("2026-12-14T12:00:00Z"));
	await run("schedule", "2", "--at", "2026-12-20T17:00", "--decision", "SH-D2");
	await run("schedule", "3", "--at", "2026-12-20T17:01", "--decision", "SH-D3");
	graph.scripted.set("container", { status: 200, body: { status_code: "ERROR", status: "2207026", id: CONTAINER } });
	setNow(new Date("2026-12-20T17:00:00Z"));
	await sweep();
	assert.deepEqual(instagram("2"), { state: "failed", at: SLOT, line: `instance (unnamed): the Instagram container ${CONTAINER} of shop/2 is ERROR (2207026)` });
	graph.scripted.delete("container");
	graph.scripted.set("media-publish", "not-json");
	setNow(new Date("2026-12-20T17:01:00Z"));
	await sweep();
	const unanswered = "instance (unnamed): the answer for the Instagram post of shop/3 is not JSON";
	assert.deepEqual(instagram("3"), { state: "unknown", at: "2026-12-20T17:01Z", line: unanswered });
	const lost = `marketing-meta: draft shop/3's Instagram slot 2026-12-20T17:01Z is unknown: ${unanswered}; nothing retries on its own; check arthur meta posts --network instagram before asking again`;
	assert.deepEqual(told().slice(-2), [["coordinator-message", { text: lost, project: "shop" }], ["notice", { text: lost }]]);
	assert.equal(told().filter(([name]) => name === "notice").length, 3, "each end that did not publish is the owner's notice");
});

test("a draft edited by hand after the yes (its text, picture or slot) fails its slot without a request; a slot whose time is not a time is missed", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder, sweep, setNow, edit, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two", "Three", "Four"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	for (const n of ["1", "2", "3", "4"]) await run("schedule", n, "--at", "2026-12-20T17:00", "--decision", `SH-D${n}`);
	edit("1", (kept) => ({ ...kept, text: "Something the owner never saw" }));
	writeFileSync(join(folder, "drafts", "shop", "2", "picture.jpg"), Buffer.concat([JPEG, Buffer.from([1])]));
	edit("3", (kept) => ({ ...kept, states: { instagram: { ...kept.states.instagram, at: "2026-12-15T09:00Z" } } }));
	edit("4", (kept) => ({ ...kept, states: { instagram: { ...kept.states.instagram, at: "soon" } } }));
	graph.seen.length = 0;
	setNow(new Date("2026-12-15T09:00:00Z"));
	await sweep();
	assert.equal(instagram("3")?.line, "the draft changed since the owner's yes", "a slot moved earlier is not the slot he said yes to");
	setNow(new Date("2026-12-20T17:00:00Z"));
	await sweep();
	for (const n of ["1", "2"]) assert.deepEqual(instagram(n), { state: "failed", at: SLOT, line: "the draft changed since the owner's yes" }, n);
	assert.deepEqual(instagram("4"), { state: "missed", at: "soon", line: "more than 30 minutes late" });
	assert.deepEqual(graph.seen, [], "nothing sent");
});

test("a slot left publishing by an Arthur that stopped mid-send becomes unknown; one this process is sending is left to it", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, sweep, setNow, told, edit, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	for (const n of ["1", "2"]) await run("schedule", n, "--at", "2026-12-20T17:00", "--decision", `SH-D${n}`);
	edit("1", (kept) => ({ ...kept, states: { instagram: { ...kept.states.instagram, state: "publishing" } } }));
	setNow(new Date("2026-12-20T17:00:00Z"));
	// Two sweeps at once, as when one outlasts its minute: draft 2 is sent once.
	await Promise.all([sweep(), sweep()]);
	assert.deepEqual(instagram("1"), { state: "unknown", at: SLOT, line: "Arthur stopped while it was publishing it" });
	const said = `marketing-meta: draft shop/1 is unknown on instagram, its slot ${SLOT}: Arthur stopped while it was publishing it; check arthur meta posts and arthur meta scheduled before publishing again`;
	assert.deepEqual(told().filter(([name]) => name === "notice"), [["notice", { text: said }]]);
	assert.equal(instagram("2")?.state, "published");
	assert.equal(paths(graph.seen).filter((each) => each === `POST ${IG}/media_publish`).length, 1, "draft 2 sent once");
});

// Another process (an `arthur meta delete` in a shell) writing under the draft's lock: it takes the lock, says so, and while
// the sweep waits for that lock, makes the slot a draft again; the sweep then finds no slot to send.
const UNSCHEDULER = `
import { readFileSync, writeFileSync } from "node:fs";
import { withLock } from "@arthur/core/lock";
const [lock, path, ready] = process.argv.slice(1);
withLock(lock, () => {
	writeFileSync(ready, "");
	Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
	writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, "utf8")), states: { instagram: { state: "draft" } } }));
});`;

test("a slot another process frees while the sweep waits for the draft's lock is left as that process wrote it", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder, sweep, setNow, told, instagram } = await load(t, graph.url);
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Sale"), "--picture", file(JPEG));
	await run("schedule", "1", "--at", "2026-12-20T17:00", "--decision", "SH-D1");
	setNow(new Date("2026-12-20T17:00:00Z"));
	graph.seen.length = 0;
	const [at, ready] = [join(folder, "drafts", "shop", "1"), join(temporaryFolder(), "ready")];
	const other = spawn(process.execPath, ["--input-type=module", "-e", UNSCHEDULER, join(at, "draft.lock"), join(at, "draft.json"), ready], { cwd: import.meta.dirname, stdio: "inherit" });
	const exited = once(other, "exit");
	await until("the other process holds the lock", () => existsSync(ready));
	await sweep();
	assert.deepEqual(await exited, [0, null]);
	assert.deepEqual([instagram("1"), told(), graph.seen], [{ state: "draft" }, [], []], "nothing sent, nothing missed");
});

test("start() sweeps the slots at once and each minute, and stop() ends it", async (t) => {
	const graph = await fakeGraph(t);
	const { plugin, run, file, setNow, instagram } = await load(t, graph.url);
	for (const text of ["One", "Two", "Three"]) await run("draft", "new", "--networks", "instagram", "--text-file", file(text), "--picture", file(JPEG));
	for (const [n, at] of [["1", "17:00"], ["2", "17:01"], ["3", "17:02"]]) await run("schedule", n ?? "", "--at", `2026-12-20T${at}`, "--decision", `SH-D${n}`);
	t.mock.timers.enable({ apis: ["setInterval"] });
	setNow(new Date("2026-12-20T17:00:00Z"));
	plugin.start?.();
	await until("the due slot published at start", () => instagram("1")?.state === "published");
	assert.equal(instagram("2")?.state, "scheduled");
	setNow(new Date("2026-12-20T17:01:00Z"));
	t.mock.timers.tick(60_000);
	await until("the next minute's slot published", () => instagram("2")?.state === "published");
	plugin.stop?.();
	setNow(new Date("2026-12-20T17:02:00Z"));
	t.mock.timers.tick(60_000);
	assert.equal(instagram("3")?.state, "scheduled", "no sweep after stop");
});
