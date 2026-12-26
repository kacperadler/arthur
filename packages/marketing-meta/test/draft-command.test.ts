import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type TestContext, test } from "node:test";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { fakeHost, temporaryFolder, until } from "@arthur/core/testing";
import { type Draft, numbers, readDraft } from "../src/drafts.ts";
import { marketingMeta } from "../src/marketing-meta.ts";
import { fakeGraph, PAGE, TOKEN } from "./fake-graph.ts";

// `arthur meta drafts|draft new|edit|show|drop` on the fake host (spec/roadmap.md, entry 123): drafts live in the
// plugin's own folder, the picture is checked first, then the caption, and a scheduled, published or unknown draft is
// neither edited nor dropped. docs/commands/meta.md.

const ENV = { ARTHUR_MARKETING_META_TOKEN: TOKEN };
const IG = PAGE.instagram?.id ?? "";
const MB = 1024 * 1024;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 1, 2, 3]);

const PROJECTS = [
	{ name: "shop", prefix: "SH", pieces: marketingMeta.project({ page: PAGE.id, instagram: IG }) },
	{ name: "site", prefix: "SI", pieces: marketingMeta.project({ page: PAGE.id }) },
];

// The plugin on a fake host against the fake at `url`; `run` runs `arthur meta`, `file` writes a fixture and returns
// its path, `draft` reads a kept draft.json.
async function load(t: TestContext, url: string) {
	const plugin = marketingMeta({ instances: [{ tokenEnv: "ARTHUR_MARKETING_META_TOKEN" }], apiUrl: url });
	const fake = fakeHost({ name: "marketing-meta", options: plugin.options, env: ENV });
	fake.provide("projects", () => PROJECTS);
	await fake.setup(plugin);
	const command = fake.commands.find((each) => each.name === "meta");
	const fixtures = temporaryFolder();
	let wrote = 0;
	return {
		folder: fake.host.folder,
		file(bytes: string | Buffer): string {
			const path = join(fixtures, `fixture-${++wrote}`);
			writeFileSync(path, bytes);
			return path;
		},
		draft: (project: string, n: string) => JSON.parse(readFileSync(join(fake.host.folder, "drafts", project, n, "draft.json"), "utf8")) as Draft,
		async run(project: string | undefined, ...args: string[]) {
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
		},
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

test("draft new keeps the text and a copy of the picture, numbers drafts up, and show prints networks, states, picture path and the key", async (t) => {
	const graph = await fakeGraph(t);
	const { run, file, folder } = await load(t, graph.url);
	const text = file("Winter sale\n#everything on the shelf");
	assert.deepEqual(await run("shop", "draft", "new", "--networks", "facebook,instagram", "--text-file", text, "--picture", file(JPEG)), { code: 0, out: "draft shop/1", err: "" });
	assert.deepEqual(readFileSync(join(folder, "drafts", "shop", "1", "picture.jpg")), JPEG, "the copy is the picture's bytes");
	assert.deepEqual(await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text), { code: 0, out: "draft shop/2", err: "" });
	const shown = (await run("shop", "draft", "show", "1")).out.split("\n");
	assert.equal(shown[0], "draft shop/1");
	assert.equal(shown[1], "networks: facebook, instagram");
	assert.deepEqual([shown[2], shown[3]], ["facebook: draft", "instagram: draft"]);
	assert.equal(shown[4], `picture: ${join(folder, "drafts", "shop", "1", "picture.jpg")}`);
	assert.match(shown[5] ?? "", /^key: [0-9a-f]{12}$/);
	assert.deepEqual(shown.slice(6), ["text:", "Winter sale", "#everything on the shelf"]);
	const bare = (await run("shop", "draft", "show", "2")).out.split("\n");
	assert.equal(bare[3], "picture: none");
	assert.notEqual(bare[4]?.slice(5), shown[5]?.slice(5), "the key hashes networks, text and picture");
	assert.equal((await run("shop", "drafts")).out, "shop/1 facebook:draft instagram:draft Winter sale\nshop/2 facebook:draft Winter sale");
	assert.deepEqual(graph.seen, [], "drafts ask Meta nothing");
});

test("draft new checks the picture first, then the caption: not a JPEG, over 8 MB for Instagram or 10 MB for Facebook, 2200 characters, 30 hashtags, 20 @tags, an empty text with no picture", async (t) => {
	const { run, file } = await load(t, (await fakeGraph(t)).url);
	const text = file("A post");
	const giant = (size: number) => {
		const bytes = Buffer.alloc(size, 0xaa);
		JPEG.copy(bytes);
		return bytes;
	};
	const wrong = (project: string, ...args: string[]) => refusal(run(project, "draft", "new", ...args));
	assert.equal(await wrong("shop", "--networks", "facebook", "--text-file", text, "--picture", file(Buffer.from([0x89, 0x50, 0x4e, 0x47]))), "the picture is not a JPEG (its first bytes are not a JPEG's)");
	assert.equal(await wrong("shop", "--networks", "facebook,instagram", "--text-file", text, "--picture", file(giant(8 * MB + 1))), "the picture is 8.0 MB; at most 8 MB for Instagram");
	assert.equal(await wrong("shop", "--networks", "facebook", "--text-file", text, "--picture", file(giant(10 * MB + 1))), "the picture is 10.0 MB; at most 10 MB for Facebook");
	assert.equal((await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text, "--picture", file(giant(10 * MB)))).code, 0, "10 MB exactly passes for Facebook");
	assert.equal(await wrong("shop", "--networks", "facebook", "--text-file", file("x".repeat(2201))), "the text is 2201 characters; at most 2200");
	assert.equal((await run("shop", "draft", "new", "--networks", "facebook", "--text-file", file("x".repeat(2200)))).code, 0, "2200 exactly passes");
	assert.equal(await wrong("shop", "--networks", "facebook", "--text-file", file(Array.from({ length: 31 }, (_, i) => `#tag${i}`).join(" "))), "the text has 31 hashtags; at most 30");
	assert.equal(await wrong("shop", "--networks", "facebook", "--text-file", file(Array.from({ length: 21 }, (_, i) => `@who${i}`).join(" "))), "the text has 21 @tags; at most 20");
	assert.equal(await wrong("shop", "--networks", "facebook", "--text-file", file("  \n ")), "an empty text with no picture: nothing to post");
	assert.equal((await run("shop", "draft", "new", "--networks", "facebook", "--text-file", file(""), "--picture", file(JPEG))).code, 0, "an empty text with a picture passes");
	// The picture is checked before the caption, as the roadmap orders the checks.
	assert.equal(await wrong("shop", "--networks", "facebook", "--text-file", file("x".repeat(2201)), "--picture", file(Buffer.from([1, 2, 3]))), "the picture is not a JPEG (its first bytes are not a JPEG's)");
	assert.equal(await wrong("shop", "--networks", "facebook,facebook", "--text-file", text), "--networks facebook,facebook: a comma-separated list of facebook and instagram, each at most once");
	assert.equal(await wrong("shop", "--networks", "x", "--text-file", text), "--networks x: a comma-separated list of facebook and instagram, each at most once");
	assert.equal(await wrong("site", "--networks", "instagram", "--text-file", text), "project site names no instagram in its marketingMeta.project(...); its Facebook Page alone");
	assert.match(await wrong("shop", "--networks", "facebook", "--text-file", "/nowhere/none.txt"), /^--text-file \/nowhere\/none\.txt: cannot read it \(ENOENT\)$/);
	assert.match(await wrong("shop", "--networks", "facebook", "--text-file", text, "--picture", "/nowhere/none.jpg"), /^--picture \/nowhere\/none\.jpg: cannot read it \(ENOENT\)$/);
});

test("draft edit rechecks everything, resets each network to draft and changes the key; a scheduled, publishing, published or unknown draft is neither edited nor dropped", async (t) => {
	const { run, file, folder, draft } = await load(t, (await fakeGraph(t)).url);
	await run("shop", "draft", "new", "--networks", "facebook", "--text-file", file("First try"));
	const before = (await run("shop", "draft", "show", "1")).out;
	assert.equal(await refusal(run("shop", "draft", "edit", "1")), "nothing to change: give --text-file, --picture, --video, --cover, --ai, --no-ai, --networks or --alt");
	assert.deepEqual(await run("shop", "draft", "edit", "1", "--text-file", file("Second try"), "--networks", "facebook,instagram"), { code: 0, out: "draft shop/1 edited: its key changed, so an old decision no longer fits", err: "" });
	const after = (await run("shop", "draft", "show", "1")).out;
	assert.notEqual(/key: (\w+)/.exec(after)?.[1], /key: (\w+)/.exec(before)?.[1], "the key follows the content");
	assert.ok(after.includes("networks: facebook, instagram") && after.includes("Second try"));
	assert.equal(await refusal(run("shop", "draft", "edit", "1", "--picture", file(Buffer.from([1])))), "the picture is not a JPEG (its first bytes are not a JPEG's)");
	// A failed network goes back to draft on an edit: the content it failed with is gone.
	const path = join(folder, "drafts", "shop", "1", "draft.json");
	const kept = draft("shop", "1");
	// Instagram's `publishing`, a slot arthur run is sending (entry 124), is refused the same way.
	for (const [network, state] of [["facebook", "scheduled"], ["facebook", "published"], ["facebook", "unknown"], ["instagram", "publishing"]]) {
		writeFileSync(path, JSON.stringify({ ...kept, states: { ...kept.states, [network ?? ""]: { state, id: "134895793791914_9" } } }));
		const why = `draft shop/1 is ${state} on ${network}: a scheduled, publishing, published or unknown draft is not edited or dropped`;
		assert.equal(await refusal(run("shop", "draft", "edit", "1", "--text-file", file("x"))), why, state);
		assert.equal(await refusal(run("shop", "draft", "drop", "1")), why, state);
	}
	writeFileSync(path, JSON.stringify({ ...kept, states: { facebook: { state: "failed", line: "error 368" }, instagram: { state: "missed", at: "2026-12-20T17:00Z" } } }));
	assert.equal((await run("shop", "draft", "edit", "1", "--text-file", file("Third try"))).code, 0, "a failed or missed draft is edited");
	assert.deepEqual([draft("shop", "1").states.facebook?.state, draft("shop", "1").states.instagram?.state], ["draft", "draft"]);
	assert.deepEqual(await run("shop", "draft", "drop", "1"), { code: 0, out: "draft shop/1 dropped", err: "" });
	assert.equal(existsSync(join(folder, "drafts", "shop", "1")), false, "the folder is gone");
	assert.equal((await run("shop", "drafts")).out, "no drafts");
	assert.equal(await refusal(run("shop", "draft", "show", "1")), "draft shop/1 does not exist; arthur meta drafts lists them");
	assert.equal(await refusal(run("shop", "draft", "show", "x1")), "x1 is not a draft number; arthur meta drafts lists them");
	// The next number follows the highest draft kept, so a drop of the last one frees its number.
	await run("shop", "draft", "new", "--networks", "facebook", "--text-file", file("Again"));
	assert.equal((await run("shop", "drafts")).out, "shop/1 facebook:draft Again");
});

test("a draft.json that is not what arthur meta wrote is one line naming the file", async (t) => {
	const { run, folder } = await load(t, (await fakeGraph(t)).url);
	mkdirSync(join(folder, "drafts", "shop", "7"), { recursive: true });
	const path = join(folder, "drafts", "shop", "7", "draft.json");
	for (const broken of [
		"{not json",
		JSON.stringify({ text: 5, networks: ["facebook"], states: { facebook: { state: "draft" } } }),
		JSON.stringify({ text: "x", alt: 5, networks: ["facebook"], states: { facebook: { state: "draft" } } }),
		JSON.stringify({ text: "x", networks: ["x"], states: {} }),
		JSON.stringify({ text: "x", networks: ["facebook", "x"], states: { facebook: { state: "draft" }, x: { state: "draft" } } }),
		JSON.stringify({ text: "x", networks: [], states: "ok" }),
		JSON.stringify({ text: "x", alt: "Z\n", networks: ["facebook"], states: { facebook: { state: "draft" } } }),
		JSON.stringify({ text: "x", networks: [], states: null }),
		JSON.stringify({ text: "x", networks: ["facebook"], states: { facebook: { state: "odd" } } }),
	]) {
		writeFileSync(path, broken);
		assert.equal(await refusal(run("shop", "draft", "show", "7")), `draft shop/7 is broken: ${path} is not what arthur meta wrote; fix or remove it`, broken);
	}
});

test("draft new claims its number by creating its folder alone: a taken number goes to the next, the taken folder untouched; a folder without draft.json is not a draft", async (t) => {
	const { run, file, folder } = await load(t, (await fakeGraph(t)).url);
	const text = file("Spring sale");
	await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text);
	// Another writer claimed 2 and has kept only its picture so far; a file named 3 takes that number too.
	const other = join(folder, "drafts", "shop", "2");
	mkdirSync(other);
	writeFileSync(join(other, "picture.jpg"), JPEG);
	writeFileSync(join(folder, "drafts", "shop", "3"), "not a folder");
	assert.deepEqual(await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text), { code: 0, out: "draft shop/4", err: "" });
	assert.deepEqual(readdirSync(other), ["picture.jpg"], "the other writer's folder is untouched");
	assert.equal(readFileSync(join(folder, "drafts", "shop", "3"), "utf8"), "not a folder");
	assert.deepEqual(readdirSync(join(folder, "drafts", "shop", "4")), ["draft.json"], "a text-only draft takes no other writer's picture");
	assert.equal((await run("shop", "drafts")).out, "shop/1 facebook:draft Spring sale\nshop/4 facebook:draft Spring sale");
	assert.equal(await refusal(run("shop", "draft", "show", "2")), "draft shop/2 does not exist; arthur meta drafts lists them");
	// Once the other writer's draft.json is in place, its draft is there, its own.
	writeFileSync(join(other, "draft.json"), JSON.stringify({ text: "Other", networks: ["facebook"], states: { facebook: { state: "draft" } } }));
	assert.equal((await run("shop", "drafts")).out, "shop/1 facebook:draft Spring sale\nshop/2 facebook:draft Other\nshop/4 facebook:draft Spring sale");
	assert.deepEqual(await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text), { code: 0, out: "draft shop/5", err: "" });
	// A folder that cannot be created for another reason than a taken number is refused, not retried forever.
	if (process.getuid?.() === 0) return;
	chmodSync(join(folder, "drafts", "shop"), 0o555);
	t.after(() => chmodSync(join(folder, "drafts", "shop"), 0o755));
	assert.match(await refusal(run("shop", "draft", "new", "--networks", "facebook", "--text-file", text)), /^EACCES: permission denied, mkdir '.*\/drafts\/shop\/6'$/);
});

test("draft new tries 100 numbers at most: 100 taken in a row are refused in one line, creating nothing; 99 taken leave the 100th", async (t) => {
	const { run, file, folder } = await load(t, (await fakeGraph(t)).url);
	const drafts = join(folder, "drafts", "shop");
	for (let n = 1; n <= 100; n++) mkdirSync(join(drafts, String(n)), { recursive: true });
	const text = file("Spring sale");
	assert.equal(await refusal(run("shop", "draft", "new", "--networks", "facebook", "--text-file", text)), `no free draft number: shop/1 to shop/100 are taken in ${drafts} without a draft.json; remove those that are not drafts`);
	assert.equal(readdirSync(drafts).length, 100, "no folder past the 100 tries");
	rmSync(join(drafts, "100"), { recursive: true });
	assert.deepEqual(await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text), { code: 0, out: "draft shop/100", err: "" });
});

test("two writers at once never share a number: each of their drafts is kept, with its own text", async () => {
	const folder = temporaryFolder();
	const drafts = pathToFileURL(join(import.meta.dirname, "..", "src", "drafts.ts")).href;
	// Each writer says it is ready and waits for the go, so the two claim at the same time.
	const script = [
		`import { existsSync, writeFileSync } from "node:fs"; import { claim, writeDraft } from ${JSON.stringify(drafts)};`,
		`const [folder, who] = process.argv.slice(1); writeFileSync(folder + "/ready-" + who, ""); while (!existsSync(folder + "/go"));`,
		`for (let i = 0; i < 200; i++) { const n = claim(folder, "shop"); writeDraft(folder, "shop", n, { text: who + " " + i, networks: ["facebook"], states: { facebook: { state: "draft" } } }); console.log(n); }`,
	].join("\n");
	const writers = ["a", "b"].map((who) => promisify(execFile)(process.execPath, ["--input-type=module", "-e", script, folder, who]));
	await until("both writers ready", () => existsSync(join(folder, "ready-a")) && existsSync(join(folder, "ready-b")));
	writeFileSync(join(folder, "go"), "");
	const said = (await Promise.all(writers)).map(({ stdout }) => stdout.trim().split("\n"));
	assert.equal(new Set(said.flat()).size, 400, "400 answers, 400 numbers");
	assert.equal(numbers(folder, "shop").length, 400, "400 drafts kept");
	for (const [w, who] of ["a", "b"].entries()) for (const [i, n] of (said[w] ?? []).entries()) assert.equal(readDraft(folder, "shop", n)?.text, `${who} ${i}`, `${who}'s draft ${n}`);
});

test("drafts lists a folder of 1 to 6 digits holding its draft.json, no other name, and draft new counts on from the highest", async (t) => {
	const { run, file, folder } = await load(t, (await fakeGraph(t)).url);
	for (const name of ["notes", "1234567", "123456"]) {
		mkdirSync(join(folder, "drafts", "shop", name), { recursive: true });
		writeFileSync(join(folder, "drafts", "shop", name, "draft.json"), JSON.stringify({ text: name, networks: ["facebook"], states: { facebook: { state: "draft" } } }));
	}
	assert.equal((await run("shop", "drafts")).out, "shop/123456 facebook:draft 123456");
	assert.deepEqual(await run("shop", "draft", "new", "--networks", "facebook", "--text-file", file("Next")), { code: 0, out: "draft shop/123457", err: "" });
});

test("--alt is kept, shown and part of the key; refused without a picture, empty, holding a control character or over 1000 characters; a draft from before alt existed reads and keeps its hash", async (t) => {
	const { run, file, folder, draft } = await load(t, (await fakeGraph(t)).url);
	const text = file("Sale");
	assert.deepEqual(await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text, "--picture", file(JPEG), "--alt", "A red scarf on snow"), { code: 0, out: "draft shop/1", err: "" });
	assert.equal(draft("shop", "1").alt, "A red scarf on snow", "the alt text is kept in the draft");
	const shown = (await run("shop", "draft", "show", "1")).out.split("\n");
	assert.equal(shown[4], "alt: A red scarf on snow", "show prints the alt text after the picture");
	assert.match(shown[5] ?? "", /^key: [0-9a-f]{12}$/);
	// The same content without the alt text makes another key: the owner's yes covers the alt text too.
	await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text, "--picture", file(JPEG));
	const bare = (await run("shop", "draft", "show", "2")).out.split("\n");
	assert.equal(bare[4]?.startsWith("key:"), true, "no alt line for a draft without one");
	assert.notEqual(bare[4], shown[5], "the key hashes the alt text");
	// An edit changing only the alt text changes the key; one not naming --alt keeps the kept alt text.
	assert.equal((await run("shop", "draft", "edit", "1", "--alt", "A blue scarf on snow")).code, 0);
	const edited = (await run("shop", "draft", "show", "1")).out.split("\n");
	assert.deepEqual([edited[4], edited[5] === shown[5]], ["alt: A blue scarf on snow", false], "a changed alt text needs a new yes");
	await run("shop", "draft", "edit", "1", "--text-file", file("Other"));
	assert.equal(draft("shop", "1").alt, "A blue scarf on snow", "an edit without --alt keeps it");
	// Refused: --alt without a picture (new, and edit of a picture-less draft), empty, a control character (a line
	// break could imitate the text's lines in the key and print a fake line in show), over 1000 code points.
	assert.equal(await refusal(run("shop", "draft", "new", "--networks", "facebook", "--text-file", text, "--alt", "x")), "--alt describes a picture and this draft has none: give --picture too");
	await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text);
	assert.equal(await refusal(run("shop", "draft", "edit", "3", "--alt", "x")), "--alt describes a picture and this draft has none: give --picture too");
	assert.equal(await refusal(run("shop", "draft", "new", "--networks", "facebook", "--text-file", text, "--picture", file(JPEG), "--alt", " ")), "--alt is empty: write what the picture shows");
	assert.equal(await refusal(run("shop", "draft", "new", "--networks", "facebook", "--text-file", text, "--picture", file(JPEG), "--alt", "é".repeat(1001))), "the alt text is 1001 characters; at most 1000");
	for (const sneaky of ["Z\n", "two\nlines", "a\rb", "bell\u0007"]) assert.equal(await refusal(run("shop", "draft", "new", "--networks", "facebook", "--text-file", text, "--picture", file(JPEG), "--alt", sneaky)), "--alt holds a line break or another control character: write one plain line", JSON.stringify(sneaky));
	assert.equal((await run("shop", "draft", "new", "--networks", "facebook", "--text-file", text, "--picture", file(JPEG), "--alt", "é".repeat(1000))).code, 0, "1000 exactly passes");
	// A draft.json from before this ticket (no alt key) reads, and the hash the owner's yes was recorded under stands.
	mkdirSync(join(folder, "drafts", "shop", "9"), { recursive: true });
	writeFileSync(join(folder, "drafts", "shop", "9", "picture.jpg"), JPEG);
	writeFileSync(join(folder, "drafts", "shop", "9", "draft.json"), JSON.stringify({ text: "Old post", networks: ["facebook"], states: { facebook: { state: "draft" } } }));
	const was = createHash("sha256").update("facebook\nOld post\n\n").update(JPEG).digest("hex").slice(0, 12);
	assert.equal((await run("shop", "draft", "show", "9")).out.split("\n")[4], `key: ${was}`, "an old draft keeps its hash");
	// The review's collision (2026-12-15): text "X\n\nalt:Z" with no alt against text "X" with alt "Z" must not share
	// a key; with no line break in the alt, `alt:<alt>` is the hash's last newline-free segment, which no text imitates.
	await run("shop", "draft", "new", "--networks", "facebook", "--text-file", file("X\n\nalt:Z"), "--picture", file(JPEG));
	await run("shop", "draft", "new", "--networks", "facebook", "--text-file", file("X"), "--picture", file(JPEG), "--alt", "Z");
	const [posing, honest] = await Promise.all([run("shop", "draft", "show", "10"), run("shop", "draft", "show", "11")]);
	assert.notEqual(/key: (\w+)/.exec(posing.out)?.[1], /key: (\w+)/.exec(honest.out)?.[1], "a text posing as an alt line makes another key");
	// Nor can a hand edit after the yes rebuild it: an alt with a line break is not what arthur meta wrote.
	writeFileSync(join(folder, "drafts", "shop", "9", "draft.json"), JSON.stringify({ text: "X", alt: "Z\n", networks: ["facebook"], states: { facebook: { state: "draft" } } }));
	assert.match(await refusal(run("shop", "draft", "show", "9")), /is broken: .* is not what arthur meta wrote/);
});
