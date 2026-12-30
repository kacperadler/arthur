import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { once } from "node:events";
import fs, { existsSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { syncBuiltinESMExports } from "node:module";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import type { Draft } from "../src/drafts.ts";
import { slotSweeper } from "../src/instagram-slots.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { UPLOAD_TIMEOUT_SECONDS } from "../src/rupload.ts";
import { fakeGraph, graphError, MEDIA, PAGE, type Scripted, split, TOKEN } from "./fake-graph.ts";

// Video drafts and Facebook Reels (spec/roadmap.md, entry 133) on the fake host, against the fake Graph API and its
// upload host: the video kept and checked, the reel uploaded and published or scheduled only on the owner's recorded
// decision over the exact video and text. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const IG = PAGE.instagram?.id ?? "";
const MB = 1024 * 1024;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 8, 7]);
const video = (brand: string, rest = "frames of the first cut") => Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from(`ftyp${brand}`), Buffer.from(rest)]);
const MP4 = video("isom");
const MOV = video("qt  ");
const PROJECTS = [{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id, instagram: IG }) }];
const REEL = ["draft", "new", "--kind", "reel", "--networks", "facebook"];

// The plugin on a fake host at 2026-12-14T12:00:00Z whose apiUrl and uploadUrl are the fake's; `gate.approved` set, the
// fake `decision.owner` lets only that key through; `gate.then` runs as it answers; `uses` what it was asked.
async function load(t: TestContext, url: string, uploadUrl = `${url}/`) {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url, uploadUrl });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV, now: new Date("2026-12-14T12:00:00Z") });
	fake.provide("projects", () => PROJECTS);
	const gate = { approved: undefined as string | undefined, then: () => {} };
	const uses: { readonly what: string }[] = [];
	fake.provide("decision.owner", (use: { readonly id: string; readonly what: string }) => {
		uses.push(use);
		gate.then();
		return gate.approved !== undefined && use.what !== gate.approved ? `${use.id} lets through ${gate.approved}, not ${use.what}` : "";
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
	const folder = (n: string) => join(fake.host.folder, "drafts", "shop", n);
	const draft = (n: string) => JSON.parse(readFileSync(join(folder(n), "draft.json"), "utf8")) as Draft;
	return {
		run,
		gate,
		uses,
		fake,
		folder,
		draft,
		setNow: fake.setNow,
		file(bytes: string | Buffer): string {
			const path = join(fixtures, `fixture-${++wrote}`);
			writeFileSync(path, bytes);
			return path;
		},
		async key(n: string): Promise<string> {
			return /key: ([0-9a-f]{12})/.exec((await run("draft", "show", n)).out)?.[1] ?? "";
		},
		state: (n: string) => draft(n).states.facebook,
		edit(n: string, change: (kept: Draft) => object) {
			writeFileSync(join(folder(n), "draft.json"), JSON.stringify(change(draft(n))));
		},
	};
}

async function refusal(run: Promise<unknown>): Promise<string> {
	const error = await run.then(
		() => assert.fail("expected a refusal"),
		(error: Error) => error,
	);
	assert.doesNotMatch(error.message, /\n/);
	assert.ok(!error.message.includes(TOKEN), `the token appears in: ${error.message}`);
	return error.message;
}

// What went to Meta, a line a request: the method, the path under the version and, for a form or a read, what it asked.
const asked = (seen: readonly { readonly method: string; readonly path: string; readonly query: Readonly<Record<string, string>>; readonly fields?: Readonly<Record<string, string>> }[]) =>
	seen.map(({ method, path, query, fields }) => `${method} ${path.replace(/^\/v27\.0\//, "")}${query.fields === undefined ? "" : ` ${query.fields}`}${fields?.upload_phase === undefined ? "" : ` ${fields.upload_phase}`}`);

test("a reel draft keeps its video as video.mp4 or video.mov and its cover, marks reel and ai, needs no text, and an edit replaces the video and changes the key", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder, draft, key } = await load(t, graph.url);
	assert.deepEqual(await run(...REEL, "--video", file(MP4), "--cover", file(JPEG), "--ai"), { code: 0, out: "draft shop/1", err: "" });
	assert.deepEqual([draft("1").kind, draft("1").ai, draft("1").text], ["reel", true, ""]);
	assert.deepEqual([readFileSync(join(folder("1"), "video.mp4")), readFileSync(join(folder("1"), "cover.jpg"))], [MP4, JPEG]);
	const shown = (await run("draft", "show", "1")).out;
	assert.deepEqual(shown.split("\n").filter((line) => !line.startsWith("key: ")), ["draft shop/1", "kind: reel", "ai: yes", "networks: facebook", "facebook: draft", `video: ${join(folder("1"), "video.mp4")}`, `cover: ${join(folder("1"), "cover.jpg")} (Instagram's: Meta picks a Facebook Reel's cover from the video)`, "text:", ""]);
	assert.equal((await run("drafts")).out, "shop/1 reel ai facebook:draft");
	const keys = [await key("1")];
	await run("draft", "edit", "1", "--video", file(MOV));
	assert.deepEqual(readdirSync(folder("1")).toSorted(), ["cover.jpg", "draft.json", "video.mov"], "the other name's file is gone");
	keys.push(await key("1"));
	await run("draft", "edit", "1", "--video", file(MP4));
	assert.deepEqual(readdirSync(folder("1")).toSorted(), ["cover.jpg", "draft.json", "video.mp4"]);
	assert.equal(await key("1"), keys[0], "the same content has the same key");
	await run("draft", "edit", "1", "--video", file(video("isom", "another cut")));
	keys.push(await key("1"));
	await run("draft", "edit", "1", "--cover", file(Buffer.concat([JPEG, Buffer.from([1])])));
	keys.push(await key("1"));
	await run("draft", "edit", "1", "--no-ai");
	keys.push(await key("1"));
	assert.equal(draft("1").ai, undefined);
	await run("draft", "edit", "1", "--ai");
	assert.equal(await key("1"), keys[3]);
	await run("draft", "edit", "1", "--text-file", file("New words"));
	keys.push(await key("1"));
	assert.equal(new Set(keys).size, keys.length, "the video, the cover, the mark and the text each change the key");
	assert.deepEqual([draft("1").kind, draft("1").text], ["reel", "New words"]);
	assert.equal((await run("draft", "drop", "1")).out, "draft shop/1 dropped");
	assert.ok(!existsSync(folder("1")));
});

test("a reel is refused without a video, with a picture or alt text, on a video that is no MP4 or MOV, a cover that is no JPEG or over 8 MB; a post takes no video; --kind story is not built", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder } = await load(t, graph.url);
	const rows: [string[], RegExp][] = [
		[REEL, /^a reel needs a video: give --video <mp4\|mov>$/],
		[[...REEL, "--video", file(MP4), "--picture", file(JPEG)], /^a reel takes no picture/],
		[[...REEL, "--video", file(MP4), "--alt", "words"], /^a reel takes no picture/],
		[[...REEL, "--video", file("RIFF....WEBP not a video")], /^the video is not an MP4 or MOV \(no ftyp box at its start\)$/],
		[[...REEL, "--video", file("")], /no ftyp box/],
		[[...REEL, "--video", join(temporaryFolder(), "absent.mp4")], /^--video .*absent\.mp4: cannot read it \(ENOENT\)$/],
		[[...REEL, "--video", temporaryFolder()], /: cannot read it \(EISDIR\)$/],
		[[...REEL, "--video", file(MP4), "--cover", file("GIF89a")], /^the cover is not a JPEG/],
		[[...REEL, "--video", file(MP4), "--cover", file(Buffer.concat([JPEG, Buffer.alloc(8 * MB)]))], /^the cover is 8\.0 MB; at most 8 MB for Instagram$/],
		[[...REEL, "--video", file(MP4), "--text-file", file("#a ".repeat(31))], /31 hashtags; at most 30$/],
		[["draft", "new", "--networks", "facebook", "--text-file", file("Words"), "--video", file(MP4)], /^--video and --cover are a reel's/],
		[["draft", "new", "--networks", "facebook", "--text-file", file("Words"), "--cover", file(JPEG)], /^--video and --cover are a reel's: make one with arthur meta draft new --kind reel --networks <nets> --video <mp4\|mov>$/],
		[["draft", "new", "--kind", "story", "--networks", "facebook", "--video", file(MP4)], /^--kind story: reel, or leave it out for a post; Stories are not built yet \(roadmap 135\)$/],
	];
	for (const [args, message] of rows) assert.match(await refusal(run(...args)), message, args.join(" "));
	assert.equal((await run("drafts")).out, "no drafts", "nothing is claimed by a refused draft");
	assert.equal((await run("draft", "new", "--networks", "facebook")).code, 2, "a post needs --text-file");
	assert.equal((await run(...REEL, "--video", file(MP4), "--cover", file(Buffer.concat([JPEG, Buffer.alloc(8 * MB - JPEG.length)])))).code, 0, "a cover of exactly 8 MB");
	await run("draft", "new", "--networks", "facebook", "--text-file", file("A post"));
	assert.match(await refusal(run("draft", "edit", "2", "--video", file(MP4))), /^--video and --cover are a reel's/);
	assert.ok(!existsSync(join(folder("2"), "video.mp4")));
});

test("a video for Instagram is at most 300 MB, on new and on an edit that adds Instagram; Facebook states no cap", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file } = await load(t, graph.url);
	const sized = (size: number) => {
		const path = file(MP4);
		truncateSync(path, size);
		return path;
	};
	const over = sized(300 * MB + 1);
	assert.equal(await refusal(run("draft", "new", "--kind", "reel", "--networks", "instagram", "--video", over)), "the video is 300.0 MB; at most 300 MB for an Instagram Reel");
	assert.equal((await run("draft", "new", "--kind", "reel", "--networks", "facebook,instagram", "--video", sized(300 * MB))).code, 0);
	assert.equal((await run(...REEL, "--video", over)).code, 0);
	assert.equal(await refusal(run("draft", "edit", "2", "--networks", "facebook,instagram")), "the video is 300.0 MB; at most 300 MB for an Instagram Reel");
});

test("--ai marks a reel or an Instagram-only post with a picture; a Facebook post takes no mark, at the draft and at publish", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, edit, draft } = await load(t, graph.url);
	const facebook = "--ai: Meta's API takes no AI mark on a Facebook photo or text post; mark a reel or an Instagram-only post, or give --no-ai";
	assert.equal(await refusal(run("draft", "new", "--networks", "facebook,instagram", "--text-file", file("Words"), "--picture", file(JPEG), "--ai")), facebook);
	assert.equal(await refusal(run("draft", "new", "--networks", "instagram", "--text-file", file("Words"), "--ai")), "--ai marks the draft's media and this draft has none: give --picture too");
	await run("draft", "new", "--networks", "instagram", "--text-file", file("Words"), "--picture", file(JPEG), "--ai");
	assert.equal(await refusal(run("draft", "edit", "1", "--networks", "instagram,facebook")), facebook);
	assert.equal(await refusal(run("draft", "edit", "1", "--ai", "--no-ai")), "--ai and --no-ai: give one");
	assert.equal(draft("1").ai, true, "an edit keeps the mark");
	await run("draft", "edit", "1", "--text-file", file("Other words"));
	assert.equal(draft("1").ai, true);
	edit("1", (kept) => ({ ...kept, networks: ["facebook", "instagram"], states: { facebook: { state: "draft" }, instagram: { state: "draft" } } }));
	graph.seen.length = 0;
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D1")), facebook, "a hand-edited draft");
	assert.deepEqual(graph.seen, []);
});

test("a marked Instagram post tells the container is_ai_generated, published at once and from its slot", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, fake, setNow, draft } = await load(t, graph.url);
	for (const _ of [1, 2]) await run("draft", "new", "--networks", "instagram", "--text-file", file("Words"), "--picture", file(JPEG), "--ai");
	await run("publish", "1", "--decision", "SH-D1");
	await run("schedule", "2", "--at", "2026-12-20T17:00Z", "--decision", "SH-D2");
	setNow(new Date("2026-12-20T17:00:00Z"));
	const instance = { name: undefined, label: "(unnamed)", tokenEnv: "ARTHUR_MARKETING_META_TOKEN", base: graph.url, uploads: { origin: "http://127.0.0.1:9", version: "v27.0" }, token: TOKEN, hide: [TOKEN] };
	await slotSweeper(fake.host, [{ name: "shop", instance, piece: { page: PAGE.id, instagram: IG } }])();
	assert.equal(draft("2").states.instagram?.state, "published");
	assert.deepEqual(graph.seen.filter((each) => each.path === `/v27.0/${IG}/media`).map((each) => each.fields?.is_ai_generated), ["true", "true"]);
});

test("a draft.json with a kind or an ai mark arthur meta does not write is broken", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, edit, draft } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	const kept = draft("1");
	for (const change of [{ kind: "story" }, { ai: "yes" }]) {
		edit("1", () => ({ ...kept, ...change }));
		assert.match(await refusal(run("draft", "show", "1")), /^draft shop\/1 is broken/, JSON.stringify(change));
	}
	edit("1", () => ({ ...kept, kind: "post" }));
	assert.equal((await run("draft", "show", "1")).code, 0);
});

test("publish asks for the exact key, then uploads the video to uploadUrl with the token as OAuth, finishes PUBLISHED with the description and the AI mark, and records the reel and its link", async (t) => {
	const graph = await fakeGraph(t);
	const trap = await fakeGraph(t);
	const { run, file, folder, key, uses, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4), "--text-file", file("Winter sale #all"), "--ai");
	const hash = await key("1");
	graph.seen.length = 0;
	const bare = await run("publish", "1");
	assert.equal(bare.out.split("\n")[1], `arthur decision ask --kind outside --what 'meta publish shop/1 ${hash}' --question '<what he decides>' --option '<the approval>' --project shop`);
	assert.deepEqual([graph.seen, uses], [[], []]);
	// The answered upload_url is never used.
	graph.scripted.set("reels-start", { status: 200, body: { video_id: "1202100000000001", upload_url: `${new URL(trap.url).origin}/video-upload/v27.0/1202100000000001` } });
	await run(...REEL, "--video", file(MP4));
	graph.scripted.delete("reels-start");
	const sent = await run("publish", "1", "--decision", "SH-D12");
	const id = state("1")?.id ?? "";
	assert.match(id, /^\d+$/);
	assert.deepEqual(sent, { code: 0, out: `facebook: published reel ${id} https://www.facebook.com/reel/${id}/`, err: "" });
	assert.deepEqual(uses, [{ id: "SH-D12", what: `meta publish shop/1 ${hash}`, kind: "outside", use: "meta publish shop/1", project: "shop" }]);
	assert.deepEqual(asked(graph.seen), [`POST ${PAGE.id}/video_reels start`, `POST /video-upload/v27.0/${id}`, `POST ${PAGE.id}/video_reels finish`, `GET ${id} status`, `GET ${id} permalink_url`]);
	const [, upload, finish] = graph.seen;
	assert.deepEqual([upload?.auth, upload?.headers, upload?.bytes], [`OAuth ${TOKEN}`, { offset: "0", file_size: String(MP4.length), "content-type": "application/octet-stream", "content-length": String(MP4.length) }, MP4]);
	assert.deepEqual(finish?.fields, { upload_phase: "finish", video_id: id, video_state: "PUBLISHED", description: "Winter sale #all", is_ai_generated: "true" });
	assert.deepEqual(state("1"), { state: "published", id, link: `https://www.facebook.com/reel/${id}/` });
	assert.deepEqual(trap.seen, []);
	assert.deepEqual(readdirSync(folder("1")).toSorted(), ["draft.json", "video.mp4"], "the copy that went up is gone");
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D13")), `draft shop/1 is published on facebook (${id}): delete it, or make a new draft`);
});

test("a reel without text or mark sends neither; a video changed in the draft while the yes is checked goes up as the owner saw it", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder, gate } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	gate.then = () => writeFileSync(join(folder("1"), "video.mp4"), video("isom", "swapped in place"));
	await run("publish", "1", "--decision", "SH-D1");
	const [, upload, finish] = graph.seen;
	assert.deepEqual(upload?.bytes, MP4);
	assert.deepEqual(finish?.fields, { upload_phase: "finish", video_id: finish?.fields?.video_id, video_state: "PUBLISHED" });
});

test("the copy of the video that went up is closed once the publish ends, sent or refused", { skip: !existsSync("/proc/self/fd") }, async (t) => {
	const graph = await fakeGraph(t);
	const { run, file } = await load(t, graph.url);
	// The unlinked copy each open descriptor still names; one closed meanwhile names none.
	const open = () =>
		readdirSync("/proc/self/fd").filter((fd) => {
			try {
				return readlinkSync(`/proc/self/fd/${fd}`).includes("/.upload.");
			} catch {
				return false;
			}
		}).length;
	await run(...REEL, "--video", file(MP4));
	graph.scripted.set("rupload", { status: 400, body: {} });
	await refusal(run("publish", "1", "--decision", "SH-D1"));
	assert.equal(open(), 0);
	graph.scripted.delete("rupload");
	await run("publish", "1", "--decision", "SH-D2");
	assert.equal(open(), 0);
});

test("a draft edited after the decision, its video, cover, AI mark or text, makes another key and nothing is sent", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, gate, key } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4), "--cover", file(JPEG));
	gate.approved = `meta publish shop/1 ${await key("1")}`;
	const edits = [["--video", file(video("isom", "another cut"))], ["--cover", file(Buffer.concat([JPEG, Buffer.from([1])]))], ["--ai"], ["--text-file", file("Words")]];
	for (const change of edits) {
		await run("draft", "edit", "1", ...change);
		graph.seen.length = 0;
		assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /^SH-D1 lets through/, change[0]);
		assert.deepEqual(graph.seen, []);
		await run("draft", "edit", "1", "--video", file(MP4), "--cover", file(JPEG), "--no-ai", "--text-file", file(""));
		assert.equal(`meta publish shop/1 ${await key("1")}`, gate.approved);
	}
});

test("a reel for Instagram is refused before the decision and any request, alone or beside Facebook, on publish and schedule; a reel whose video is gone too", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, uses, folder } = await load(t, graph.url);
	await run("draft", "new", "--kind", "reel", "--networks", "instagram", "--video", file(MP4));
	await run("draft", "new", "--kind", "reel", "--networks", "facebook,instagram", "--video", file(MP4));
	await run(...REEL, "--video", file(MP4));
	rmSync(join(folder("3"), "video.mp4"));
	graph.seen.length = 0;
	for (const n of ["1", "2"])
		for (const verb of [["publish", n], ["schedule", n, "--at", "2026-12-20T17:00Z"]])
			assert.equal(await refusal(run(...verb, "--decision", "SH-D1")), `draft shop/${n} is a reel, and Instagram Reels are not built yet (roadmap 134): arthur meta draft edit ${n} --networks facebook`);
	assert.equal(await refusal(run("publish", "3", "--decision", "SH-D1")), "draft shop/3 has no video: arthur meta draft edit 3 --video <mp4|mov>");
	assert.match((await run("draft", "show", "3")).out, /^video: none$/m);
	assert.deepEqual([graph.seen, uses], [[], []]);
});

test("schedule takes a reel 10 minutes to 29 days ahead, Meta scheduling it SCHEDULED; unschedule deletes the video after checking its Page", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, uses, key, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4), "--text-file", file("Soon"));
	graph.seen.length = 0;
	for (const [at, message] of [["2026-12-14T11:00Z", /is past or under 10 minutes away/], ["2026-12-14T12:09Z", /under 10 minutes away: Facebook schedules a reel 10 minutes to 29 days ahead$/], ["2027-01-12T12:01Z", /is over 29 days away: Facebook schedules a reel 10 minutes to 29 days ahead$/]] as const)
		assert.match(await refusal(run("schedule", "1", "--at", at, "--decision", "SH-D1")), message, at);
	assert.deepEqual([graph.seen, uses], [[], []]);
	assert.equal((await run("schedule", "1", "--at", "2027-01-12T12:00Z")).code, 1, "29 days exactly is in the window");
	const sent = await run("schedule", "1", "--at", "2026-12-14T12:10Z", "--decision", "SH-D2");
	const id = state("1")?.id ?? "";
	assert.equal(sent.out, `facebook: scheduled reel ${id} for 2026-12-14T12:10Z`);
	assert.deepEqual(state("1"), { state: "scheduled", id, at: "2026-12-14T12:10Z" });
	assert.deepEqual(graph.seen.at(-2)?.fields, { upload_phase: "finish", video_id: id, video_state: "SCHEDULED", scheduled_publish_time: String(Date.parse("2026-12-14T12:10Z") / 1000), description: "Soon" });
	assert.equal(graph.seen.at(-1)?.query.fields, "status", "no link is read for a scheduled reel");
	assert.equal(await refusal(run("publish", "1", "--decision", "SH-D3")), `draft shop/1 is scheduled on facebook (${id}): unschedule it first`);
	graph.seen.length = 0;
	const hash = await key("1");
	uses.length = 0;
	// Another Page's video is not deleted.
	graph.scripted.set("video-from", { status: 200, body: { from: { name: "Other", id: "999" }, id } });
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D4")), `instance (unnamed): ${id} is not a video of project shop's Page (${PAGE.id}), so it is not deleted`);
	assert.equal(state("1")?.state, "scheduled");
	assert.deepEqual(asked(graph.seen), [`GET ${id} from`]);
	graph.scripted.delete("video-from");
	graph.seen.length = 0;
	assert.equal((await run("unschedule", "1", "--decision", "SH-D5")).out, `facebook: unscheduled ${id}; draft shop/1 is a draft again`);
	assert.equal(uses.at(-1)?.what, `meta unschedule shop/1 ${id} ${hash}`);
	assert.deepEqual(asked(graph.seen), [`GET ${id} from`, `DELETE ${id}`]);
	assert.deepEqual(state("1"), { state: "draft" });
	await run("schedule", "1", "--at", "2026-12-20T17:00Z", "--decision", "SH-D6");
	graph.scripted.set("video-from", graphError(400, 100, "Unsupported get request", 33));
	graph.seen.length = 0;
	const gone = state("1")?.id ?? "";
	assert.equal((await run("unschedule", "1", "--decision", "SH-D7")).out, `facebook: ${gone} is no longer scheduled on Meta, nothing deleted; draft shop/1 is a draft again`);
	assert.deepEqual(asked(graph.seen), [`GET ${gone} from`]);
});

test("delete takes a reel draft's video id, checks its Page and frees the draft; a gone reel frees it too; any other bare id is refused before the decision", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, uses, state, setNow } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	await run("publish", "1", "--decision", "SH-D1");
	const id = state("1")?.id ?? "";
	uses.length = 0;
	graph.seen.length = 0;
	assert.equal(await refusal(run("delete", "facebook", "555", "--decision", "SH-D2")), "555 is not a post id (<page id>_<post id>); arthur meta posts lists them");
	assert.deepEqual([graph.seen, uses], [[], []]);
	assert.equal((await run("delete", "facebook", id)).out.split("\n")[1], `arthur decision ask --kind outside --what 'meta delete shop/facebook/${id}' --question '<what he decides>' --option '<the approval>' --project shop`);
	graph.scripted.set("video-from", { status: 200, body: { from: { name: "Other", id: "999" }, id } });
	assert.match(await refusal(run("delete", "facebook", id, "--decision", "SH-D3")), /is not a video of project shop's Page/);
	assert.equal(state("1")?.state, "published");
	graph.scripted.delete("video-from");
	graph.seen.length = 0;
	assert.equal((await run("delete", "facebook", id, "--decision", "SH-D4")).out, `facebook ${id} deleted`);
	assert.deepEqual(asked(graph.seen), [`GET ${id} from`, `DELETE ${id}`]);
	assert.deepEqual(state("1"), { state: "draft" });
	// A post's delete reads no photo for the bare video id a reel draft holds.
	await run("publish", "1", "--decision", "SH-D4b");
	graph.seen.length = 0;
	await run("delete", "facebook", `${PAGE.id}_42`, "--decision", "SH-D4c");
	assert.deepEqual(asked(graph.seen), [`DELETE ${PAGE.id}_42`]);
	await run("delete", "facebook", state("1")?.id ?? "", "--decision", "SH-D4d");
	// A scheduled reel whose slot passed is live: only delete removes it.
	await run("schedule", "1", "--at", "2026-12-20T17:00Z", "--decision", "SH-D5");
	const live = state("1")?.id ?? "";
	setNow(new Date("2026-12-20T17:00:00Z"));
	assert.equal(await refusal(run("unschedule", "1", "--decision", "SH-D6")), `draft shop/1's scheduled facebook post went live at 2026-12-20T17:00Z: arthur meta delete facebook ${live} removes it from the Page`);
	graph.scripted.set("video-from", graphError(400, 100, "Unsupported get request", 33));
	graph.seen.length = 0;
	assert.equal((await run("delete", "facebook", live, "--decision", "SH-D7")).out, `facebook ${live} is no longer on Meta, nothing deleted`);
	assert.deepEqual(asked(graph.seen), [`GET ${live} from`]);
	assert.deepEqual(state("1"), { state: "draft" });
});

test("a reel Meta took and then could not process keeps its video id on the failed draft, and delete removes it on the owner's decision after the Page check (AR0880)", async (t) => {
	const why = "The video you tried to upload has resolution that isn't supported on Facebook for this product.";
	const graph = await fakeGraph(t, { processingError: why });
	const { run, file, uses, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	const failed = await refusal(run("schedule", "1", "--at", "2026-12-20T17:00Z", "--decision", "SH-D1"));
	const id = state("1")?.id ?? "";
	assert.match(id, /^\d+$/);
	const line = `instance (unnamed): Meta could not process reel ${id} of shop/1: ${why}`;
	assert.equal(failed, `${line}; facebook recorded failed on draft shop/1: it goes out again only on a new yes; arthur meta delete facebook ${id} removes what Meta holds of it`);
	assert.deepEqual(state("1"), { state: "failed", id, line });
	assert.match((await run("draft", "show", "1")).out, new RegExp(`^facebook: failed ${id} \\(`, "m"));
	uses.length = 0;
	graph.seen.length = 0;
	assert.equal((await run("delete", "facebook", id)).out.split("\n")[1], `arthur decision ask --kind outside --what 'meta delete shop/facebook/${id}' --question '<what he decides>' --option '<the approval>' --project shop`);
	assert.deepEqual(graph.seen, []);
	graph.scripted.set("video-from", { status: 200, body: { from: { name: "Other", id: "999" }, id } });
	assert.match(await refusal(run("delete", "facebook", id, "--decision", "SH-D2")), /is not a video of project shop's Page/);
	assert.equal(state("1")?.state, "failed");
	graph.scripted.delete("video-from");
	graph.seen.length = 0;
	assert.equal((await run("delete", "facebook", id, "--decision", "SH-D3")).out, `facebook ${id} deleted`);
	assert.equal(uses.at(-1)?.what, `meta delete shop/facebook/${id}`);
	assert.deepEqual(asked(graph.seen), [`GET ${id} from`, `DELETE ${id}`]);
	assert.deepEqual(state("1"), { state: "draft" });
});

test("a failed reel's video stays deletable once a later publish, an edit or a drop took its id off the draft, and only for its own project", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state, fake } = await load(t, graph.url);
	const gone = async (id: string) => assert.equal((await run("delete", "facebook", id, "--decision", "SH-D9")).out, `facebook ${id} deleted`);
	const fail = async () => {
		graph.scripted.set("video-status", { status: 200, body: { status: { video_status: "error" } } });
		await refusal(run("publish", "1", "--decision", "SH-D1"));
		graph.scripted.delete("video-status");
		return state("1")?.id ?? "";
	};
	await run(...REEL, "--video", file(MP4));
	const first = await fail();
	await run("publish", "1", "--decision", "SH-D2");
	const sent = state("1");
	assert.notEqual(sent?.id, first);
	await gone(first);
	assert.deepEqual(state("1"), sent, "the reel that went since keeps its state");
	await run("delete", "facebook", sent?.id ?? "", "--decision", "SH-D3");
	const edited = await fail();
	await run("draft", "edit", "1", "--text-file", file("Again"));
	await gone(edited);
	const dropped = await fail();
	await run("draft", "drop", "1");
	await gone(dropped);
	// A video id kept for another project is not this one's.
	mkdirSync(join(fake.host.folder, "reels", "site"), { recursive: true });
	writeFileSync(join(fake.host.folder, "reels", "site", "777"), "");
	assert.match(await refusal(run("delete", "facebook", "777", "--decision", "SH-D4")), /^777 is not a post id/);
});

test("a reel recorded before video ids were kept beside the drafts is deleted by the id its draft holds", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state, fake } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	await run("publish", "1", "--decision", "SH-D1");
	const id = state("1")?.id ?? "";
	rmSync(join(fake.host.folder, "reels"), { recursive: true });
	assert.equal((await run("delete", "facebook", id, "--decision", "SH-D2")).out, `facebook ${id} deleted`);
	assert.deepEqual(state("1"), { state: "draft" });
});

test("delete takes a kept video id of 1 digit and of 30, as long as Meta's start may answer", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	graph.scripted.set("rupload", { status: 400, body: {} });
	for (const id of ["7", "9".repeat(30)]) {
		graph.scripted.set("reels-start", { status: 200, body: { video_id: id } });
		await refusal(run("publish", "1", "--decision", "SH-D1"));
		assert.match((await run("delete", "facebook", id)).out, new RegExp(`--what 'meta delete shop/facebook/${id}'`), id);
	}
});

test("delete takes a video id only as 1 to 30 digits, on Facebook, held by a reel: never a path, an empty word or a post draft's photo id", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, fake, edit } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	await run("publish", "1", "--decision", "SH-D1");
	await run("draft", "new", "--networks", "facebook", "--text-file", file("A post"));
	edit("2", (kept) => ({ ...kept, states: { facebook: { state: "scheduled", id: "5550001", at: "2026-12-20T17:00Z" } } }));
	const long = "9".repeat(31);
	writeFileSync(join(fake.host.folder, "reels", "shop", long), "");
	graph.seen.length = 0;
	for (const word of ["", ".", "../shop", long, "5550001"]) assert.match(await refusal(run("delete", "facebook", word, "--decision", "SH-D2")), /is not a post id/, word);
	assert.equal(graph.seen.length, 0);
	// An Instagram media id is read and deleted as one, though a reel's kept video id has the same digits.
	writeFileSync(join(fake.host.folder, "reels", "shop", MEDIA), "");
	assert.equal((await run("delete", "instagram", MEDIA, "--decision", "SH-D3")).out, `instagram ${MEDIA} deleted`);
	assert.deepEqual(asked(graph.seen), [`GET ${MEDIA} owner,permalink`, `DELETE ${MEDIA}`]);
});

test("no answer to the finish call is unknown, never retried, its video deletable; a refused finish is failed", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	for (const script of ["not-json", { status: 200, body: { success: false } }] as const) {
		graph.scripted.set("reels-finish", script);
		graph.seen.length = 0;
		assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /facebook recorded unknown on draft shop\/1: nothing retries on its own/);
		assert.equal(graph.seen.filter((each) => each.fields?.upload_phase === "finish").length, 1);
		assert.equal(state("1")?.state, "unknown");
		assert.match(state("1")?.id ?? "", /^\d+$/);
	}
	graph.scripted.delete("reels-finish");
	assert.equal((await run("delete", "facebook", state("1")?.id ?? "", "--decision", "SH-D2")).code, 0);
	assert.deepEqual(state("1"), { state: "draft" });
});

test("Meta's throttle names the 30 reels a Page may publish in 24 hours, at the start and at the finish", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	for (const route of ["reels-start", "reels-finish"]) {
		graph.scripted.set(route, graphError(400, 613, "Calls to this api have exceeded the rate limit."));
		assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /rate limited \(error 613\).*; Meta lets a Page publish at most 30 reels through the API in 24 hours; facebook recorded failed/);
		assert.equal(state("1")?.state, "failed");
		graph.scripted.delete(route);
	}
	graph.scripted.set("reels-finish", graphError(400, 100, "Invalid parameter"));
	assert.doesNotMatch(await refusal(run("publish", "1", "--decision", "SH-D1")), /30 reels/);
});

test("Meta's processing error, or the refusal of its code, is recorded failed with Meta's line, for aspect, resolution, duration and frame rate", async (t) => {
	// The reels-publishing guide's error codes.
	const rows: [number, string][] = [
		[1363040, "The video you tried to upload has an aspect ratio that isn't supported on Facebook."],
		[1363127, "The video you tried to upload has resolution that isn't supported on Facebook for this product."],
		[1363128, "The video you tried to upload has a duration that isn't supported on Facebook for this product."],
		[1363129, "The video you tried to upload has an average frame rate that isn't supported on Facebook for this product."],
	];
	for (const [code, message] of rows) {
		const processing = await fakeGraph(t, { processingError: message });
		const first = await load(t, processing.url);
		await first.run(...REEL, "--video", first.file(MP4));
		const failed = await refusal(first.run("publish", "1", "--decision", "SH-D1"));
		const id = /reel (\d+)/.exec(failed)?.[1];
		assert.equal(failed, `instance (unnamed): Meta could not process reel ${id} of shop/1: ${message}; facebook recorded failed on draft shop/1: it goes out again only on a new yes; arthur meta delete facebook ${id} removes what Meta holds of it`);
		assert.deepEqual([first.state("1")?.state, first.state("1")?.id], ["failed", id]);
		const refused = await fakeGraph(t);
		const second = await load(t, refused.url);
		await second.run(...REEL, "--video", second.file(MP4));
		refused.scripted.set("reels-finish", graphError(400, code, message, undefined, undefined, {}));
		const unfinished = await refusal(second.run("publish", "1", "--decision", "SH-D1"));
		assert.match(unfinished, new RegExp(`error ${code} for the finish of reel \\d+ of shop/1: .*; facebook recorded failed`));
		assert.equal(second.state("1")?.id, /finish of reel (\d+)/.exec(unfinished)?.[1], "a refused finish keeps the id too");
	}
});

test("a video Meta marks in error without a message is failed; a status it cannot read leaves the reel published; a reel without a permalink_url has its id alone", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	for (const whole of ["error", "expired", "upload_failed"]) {
		graph.scripted.set("video-status", { status: 200, body: { status: { video_status: whole } } });
		assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), new RegExp(`: video_status ${whole}; facebook recorded failed`));
	}
	graph.scripted.set("video-status", { status: 200, body: { status: { video_status: "processing", publishing_phase: { error: { message: "Publishing failed" } } } } });
	assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /: Publishing failed; facebook recorded failed/);
	graph.scripted.set("video-status", graphError(500, 1, "Please try again later", undefined, undefined, {}));
	graph.scripted.set("video-permalink", graphError(400, 100, "Tried accessing nonexisting field", undefined, undefined, {}));
	const sent = await run("publish", "1", "--decision", "SH-D2");
	const id = state("1")?.id ?? "";
	const note = `its processing could not be read: instance (unnamed): error 1 for the processing of reel ${id} of shop/1: Please try again later`;
	assert.equal(sent.out, `facebook: published reel ${id} (${note})`);
	assert.deepEqual(state("1"), { state: "published", id, line: note });
	graph.scripted.clear();
	graph.scripted.set("video-permalink", { status: 200, body: { permalink_url: "https://www.facebook.com/watch/?v=9" } });
	await run(...REEL, "--video", file(MP4));
	assert.match((await run("publish", "2", "--decision", "SH-D3")).out, / https:\/\/www\.facebook\.com\/watch\/\?v=9$/);
	// A link echoing a token, control characters splitting it, is kept and printed masked.
	graph.scripted.set("video-permalink", { status: 200, body: { permalink_url: `/reel/${split(TOKEN)}/` } });
	await run(...REEL, "--video", file(MP4));
	assert.match((await run("publish", "3", "--decision", "SH-D4")).out, / https:\/\/www\.facebook\.com\/reel\/\[token\]\/$/);
	assert.equal(state("3")?.link, "https://www.facebook.com/reel/[token]/");
});

test("a reel Meta is still processing is read again until complete", async (t) => {
	const graph = await fakeGraph(t, { processing: ["in_progress", "completed"] });
	const { run, file, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	const sent = await run("publish", "1", "--decision", "SH-D1");
	assert.equal(graph.seen.filter((each) => each.query.fields === "status").length, 2);
	assert.equal(sent.out, `facebook: published reel ${state("1")?.id} https://www.facebook.com/reel/${state("1")?.id}/`);
	assert.equal(state("1")?.line, undefined);
});

test("an upload cut off is resumed once from what Meta holds, all of it held needs no second upload, and cut off twice it is failed, never published", async (t) => {
	for (const [cuts, offsets] of [[[5], ["0", "5"]], [[MP4.length], ["0"]], [[5, 2], ["0", "5"]]] as const) {
		const graph = await fakeGraph(t, { cuts });
		const { run, file, state } = await load(t, graph.url);
		await run(...REEL, "--video", file(MP4));
		graph.seen.length = 0;
		const sent = run("publish", "1", "--decision", "SH-D1");
		if (cuts.length === 2) assert.match(await refusal(sent), /the upload of reel (\d+) of shop\/1 was cut off \(ECONNRESET\); facebook recorded failed on draft shop\/1: it goes out again only on a new yes; arthur meta delete facebook \1 removes what Meta holds of it$/);
		else assert.equal((await sent).code, 0);
		const uploads = graph.seen.filter((each) => each.path.startsWith("/video-upload/"));
		assert.deepEqual(uploads.map((each) => each.headers?.offset), offsets);
		if (uploads.length === 2) assert.deepEqual([uploads[1]?.bytes, uploads[1]?.headers?.["content-length"]], [MP4.subarray(5), String(MP4.length - 5)]);
		assert.equal(graph.seen.filter((each) => each.fields?.upload_phase === "finish").length, cuts.length === 2 ? 0 : 1);
		assert.equal(state("1")?.state, cuts.length === 2 ? "failed" : "published");
		assert.match(state("1")?.id ?? "", /^\d+$/);
	}
});

test("a bytes_transfered that is no offset of the video resumes from the start; an upload whose status cannot be read is failed", async (t) => {
	for (const transferred of [MP4.length + 1, -1, 1.5, "5"]) {
		const graph = await fakeGraph(t, { cuts: [0] });
		const { run, file } = await load(t, graph.url);
		await run(...REEL, "--video", file(MP4));
		graph.scripted.set("video-status", { status: 200, body: { status: { uploading_phase: { bytes_transfered: transferred }, processing_phase: { status: "complete" } } } });
		await run("publish", "1", "--decision", "SH-D1");
		assert.deepEqual(graph.seen.filter((each) => each.path.startsWith("/video-upload/")).map((each) => each.headers?.offset), ["0", "0"], String(transferred));
	}
	const graph = await fakeGraph(t, { cuts: [0] });
	const { run, file, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	graph.scripted.set("video-status", "not-json");
	assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /is not JSON; facebook recorded failed/);
	assert.equal(state("1")?.state, "failed", "nothing is public before the finish call");
});

test("an upload Meta refuses or redirects is failed with its line, the token masked and no redirect followed", async (t) => {
	const graph = await fakeGraph(t);
	const trap = await fakeGraph(t);
	const { run, file } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	const rows: [Scripted, RegExp][] = [
		[{ status: 400, body: { debug_info: { retriable: false, type: "ProcessingFailedError", message: `Request processing failed for ${split(TOKEN)}` } } }, /answered 400 for the upload of reel \d+ of shop\/1: Request processing failed for \[token\]; facebook recorded failed/],
		[{ status: 401, body: { error: { message: "Invalid OAuth access token" } } }, /answered 401 for the upload of reel \d+ of shop\/1: Invalid OAuth access token;/],
		["not-json", /answered 200 for the upload of reel \d+ of shop\/1; facebook recorded failed/],
		[{ status: 200, body: { success: false } }, /answered 200 for the upload/],
		[{ redirect: `${trap.url}/elsewhere` }, /answered 302 for the upload/],
	];
	for (const [script, message] of rows) {
		graph.scripted.set("rupload", script);
		graph.seen.length = 0;
		assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), message);
		assert.equal(graph.seen.filter((each) => each.fields?.upload_phase === "finish").length, 0);
	}
	assert.deepEqual(trap.seen, []);
});

test("an upload has 15 minutes, every other call 30 s", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	const real = AbortSignal.timeout.bind(AbortSignal);
	const limits: number[] = [];
	// The upload's 15 minutes pass at once; every other limit stays.
	t.mock.method(AbortSignal, "timeout", (ms: number) => {
		limits.push(ms);
		return real(ms === UPLOAD_TIMEOUT_SECONDS * 1000 ? 50 : ms);
	});
	graph.scripted.set("rupload", "hang");
	assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), new RegExp(`no answer in 900 s from ${new URL(graph.url).origin} for the upload of reel`));
	assert.equal(UPLOAD_TIMEOUT_SECONDS, 900);
	assert.deepEqual([...new Set(limits)].toSorted((a, b) => a - b), [30_000, 900_000]);
	assert.equal(state("1")?.state, "failed");
});

test("a start answering no video id uploads nothing", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, state } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	for (const id of ["../../me", undefined]) {
		graph.scripted.set("reels-start", { status: 200, body: { video_id: id } });
		graph.seen.length = 0;
		assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /Meta gave no video id for the reel of shop\/1; facebook recorded failed on draft shop\/1: it goes out again only on a new yes$/);
		assert.deepEqual(asked(graph.seen), [`POST ${PAGE.id}/video_reels start`]);
		// No video id, nothing to delete: recorded as a refusal with its line alone.
		assert.deepEqual(state("1"), { state: "failed", line: "instance (unnamed): Meta gave no video id for the reel of shop/1" });
	}
});

test("a video of several chunks goes up whole, resumed from deep inside it, and its last byte is in the key", async (t) => {
	const large = video("isom", "");
	const bytes = Buffer.concat([large, Buffer.from(Array.from({ length: 3 * MB + 17 }, (_, index) => index % 251))]);
	const graph = await fakeGraph(t, { cuts: [2 * MB + 5] });
	const { run, file, key } = await load(t, graph.url);
	await run(...REEL, "--video", file(bytes));
	const hash = await key("1");
	const last = Buffer.from(bytes);
	last[last.length - 1] = 255;
	await run(...REEL, "--video", file(last));
	assert.notEqual(await key("2"), hash);
	// The key is over the video's sha256, the post's fields after it.
	const digest = createHash("sha256").update(bytes).digest("hex");
	assert.equal(hash, createHash("sha256").update(`reel - ${digest} -\nfacebook\n\n\n`).digest("hex").slice(0, 12));
	graph.seen.length = 0;
	assert.equal((await run("publish", "1", "--decision", "SH-D1")).code, 0);
	const uploads = graph.seen.filter((each) => each.path.startsWith("/video-upload/"));
	assert.deepEqual(uploads.map((each) => [each.headers?.offset, each.bytes?.length]), [["0", bytes.length], [String(2 * MB + 5), bytes.length - 2 * MB - 5]]);
	assert.ok(uploads[0]?.bytes?.equals(bytes) && uploads[1]?.bytes?.equals(bytes.subarray(2 * MB + 5)));
});

test("an upload the host refuses before it holds the whole video has its connection closed, so it neither stays beside the resume nor holds the command open", async (t) => {
	const graph = await fakeGraph(t);
	// An upload host that refuses at the first bytes, stops reading and never closes an idle connection itself.
	const uploads: IncomingMessage[] = [];
	const host = createServer((request, response) => {
		uploads.push(request);
		request.once("data", () => {
			request.pause();
			response.writeHead(400, { "Content-Type": "application/json" }).end(JSON.stringify({ debug_info: { retriable: false, type: "ProcessingFailedError", message: "Refused" } }));
		});
	});
	host.keepAliveTimeout = 0;
	await once(host.listen(0, "127.0.0.1"), "listening");
	t.after(() => {
		host.closeAllConnections();
		host.close();
	});
	const { run, file } = await load(t, graph.url, `http://127.0.0.1:${(host.address() as AddressInfo).port}/v27.0`);
	const large = file(MP4);
	truncateSync(large, 64 * MB);
	await run(...REEL, "--video", large);
	assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /answered 400 for the upload of reel \d+ of shop\/1: Refused; facebook recorded failed/);
	assert.equal(uploads.length, 2, "the upload and its resume");
	for (const upload of uploads) {
		// Read on, so the host sees what its sender did with the connection.
		upload.resume();
		await until("the refused upload's connection closes", () => upload.socket.destroyed);
		assert.equal(upload.complete, false, "the rest of the video is never sent");
	}
});

test("a copy or a write that fails leaves no partial file in the draft, on edit and on publish", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder } = await load(t, graph.url);
	await run(...REEL, "--video", file(MP4));
	// A full disk: the copy writes a part, then throws.
	const copy = t.mock.method(fs, "copyFileSync", (_source: string, target: string) => {
		writeFileSync(target, "part");
		throw Object.assign(new Error("ENOSPC: no space left on device"), { code: "ENOSPC" });
	});
	syncBuiltinESMExports();
	try {
		assert.match(await refusal(run("draft", "edit", "1", "--video", file(MOV))), /ENOSPC/);
		assert.match(await refusal(run("publish", "1", "--decision", "SH-D1")), /ENOSPC/);
		assert.equal(copy.mock.callCount(), 2);
	} finally {
		copy.mock.restore();
		syncBuiltinESMExports();
	}
	assert.deepEqual(readdirSync(folder("1")).toSorted(), ["draft.json", "video.mp4"]);
	assert.deepEqual(graph.seen, []);
	// A cover that cannot be renamed into place: a folder holds its name.
	mkdirSync(join(folder("1"), "cover.jpg"));
	assert.match(await refusal(run("draft", "edit", "1", "--cover", file(JPEG))), /EISDIR/);
	assert.deepEqual(readdirSync(folder("1")).toSorted(), ["cover.jpg", "draft.json", "video.mp4"]);
});
