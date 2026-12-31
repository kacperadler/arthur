import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { createContext, runInContext } from "node:vm";
import { fakeHost, temporaryFolder } from "@arthur/core/testing";
import { BOARD_VIEW } from "../src/board-view.ts";
import { readTools } from "../src/read-tools.ts";
import { call, request, talk } from "./client.ts";

// The board view's page: its script against a host in memory that speaks as the MCP Apps specification of 2026-01-26 says, and
// a document that knows text alone: no `innerHTML`, so a page that wrote HTML would show nothing here.

type Node = { readonly tag: string; textContent: string; readonly children: Node[]; append(child: Node): void; replaceChildren(): void };
type Message = { readonly id?: unknown; readonly method?: string; readonly params?: unknown; readonly result?: unknown };

function node(tag: string, textContent = ""): Node {
	const children: Node[] = [];
	return Object.preventExtensions({ tag, textContent, children, append: (child: Node) => void children.push(child), replaceChildren() { this.textContent = ""; children.length = 0; } });
}
// A node as `[tag, text]`, or `[tag, children]` when it holds any.
const drawn = ({ tag, textContent, children }: Node): unknown => [tag, children.length > 0 ? children.map(drawn) : textContent];

function page() {
	const sent: Message[] = [];
	const style: Record<string, unknown> = { setProperty: (name: string, value: string) => void (style[name] = value) };
	const main = node("main", "Waiting for the board");
	const parent = { postMessage: (message: Message, to: string) => void (assert.equal(to, "*"), sent.push(JSON.parse(JSON.stringify(message)))) };
	let hear: (event: object) => void = () => assert.fail("the page does not listen");
	let resized: (() => void) | undefined;
	const documentElement = { style, getBoundingClientRect: () => ({ width: 500.2, height: 90.5 }) };
	const context = createContext({
		parent,
		document: { documentElement, querySelector: (tag: string) => (tag === "main" ? main : null), createElement: (tag: string) => node(tag) },
		addEventListener: (type: string, listener: typeof hear) => void (type === "message" && (hear = listener)),
		ResizeObserver: function (this: object, told: () => void) { return { observe: (what: unknown) => void (what === documentElement && (resized = told)) }; },
	});
	runInContext(/<script>([^]*)<\/script>/.exec(BOARD_VIEW.text)?.[1] ?? "", context);
	return {
		main, sent, style,
		say: (message: object, source: unknown = parent) => hear({ source, data: { jsonrpc: "2.0", ...message } }),
		hear: (event: object) => hear({ source: parent, ...event }),
		resize: () => resized?.(),
		answer: (text: string) => hear({ source: parent, data: { jsonrpc: "2.0", method: "ui/notifications/tool-result", params: { content: [{ type: "text", text }] } } }),
	};
}

test("the page greets its host, takes its theme, then says it is ready and how large it is", () => {
	const { sent, style, say, resize } = page();
	assert.deepEqual(sent.splice(0), [{ jsonrpc: "2.0", id: "hello", method: "ui/initialize", params: { protocolVersion: "2026-01-26", appInfo: { name: "arthur-board", version: "1.0.0" }, appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] } } }]);
	resize();
	say({ id: "other", result: {} });
	say({ id: "hello", error: { code: -32000, message: "no" } });
	say({ id: "hello", method: "x", result: {} });
	assert.deepEqual(sent, [], "nothing before the host's answer");
	say({ id: "hello", result: { hostContext: { theme: "dark", styles: { variables: { "--font-sans": "Inter", "--font-mono": undefined } } } } });
	assert.deepEqual(sent.splice(0), [{ jsonrpc: "2.0", method: "ui/notifications/initialized", params: {} }]);
	assert.deepEqual([style.colorScheme, style["--font-sans"], style["--font-mono"]], ["dark", "Inter", ""]);
	resize();
	assert.deepEqual(sent.splice(0), [{ jsonrpc: "2.0", method: "ui/notifications/size-changed", params: { width: 501, height: 91 } }]);
	say({ method: "ui/notifications/host-context-changed", params: { theme: "light" } });
	say({ method: "ui/notifications/host-context-changed", params: { displayMode: "fullscreen" } });
	assert.deepEqual([style.colorScheme, style["--font-sans"]], ["light", "Inter"], "a change names only what changed");
	const bare = page();
	bare.say({ id: "hello", result: {} });
	assert.equal(bare.sent.length, 2, "a host without a context");
});

test("a ticket is a row of its id, status, kind and title; any other line stays one; a new answer replaces the last", () => {
	const { main, answer, say } = page();
	assert.deepEqual(drawn(main), ["main", "Waiting for the board"]);
	answer("AC0001 planning    feat     First  after AC0002\nAC0002 in-progress -        Two  words\n+ 1 dropped: the full board is /board all");
	const row = (...cells: string[]) => ["tr", cells.map((cell) => ["td", cell])];
	assert.deepEqual(drawn(main), ["main", [["table", [row("AC0001", "planning", "feat", "First  after AC0002"), row("AC0002", "in-progress", "-", "Two  words")]], ["p", "+ 1 dropped: the full board is /board all"]]]);
	for (const line of ["the board is empty", "unknown project x; projects: acme", "ac0001 planning feat x", "x AC0001 planning feat x", "AC planning feat x", "AC0001 planning", "cut: 12 more characters"]) {
		answer(line);
		assert.deepEqual(drawn(main), ["main", [["table", ""], ["p", line]]]);
	}
	say({ method: "ui/notifications/tool-result", params: { content: [{ type: "text", text: "one" }, { type: "text", text: "two" }] } });
	assert.deepEqual(drawn(main), ["main", [["table", ""], ["p", "one"], ["p", "two"]]]);
	say({ method: "ui/notifications/tool-cancelled", params: { reason: "stopped" } });
	assert.deepEqual(drawn(main), ["main", [["table", ""], ["p", "The call was cancelled"]]]);
});

test("the page answers its host's ping and teardown, and takes no message of another window or protocol", () => {
	const { main, sent, say, hear } = page();
	sent.length = 0;
	say({ id: 1, method: "ping" });
	say({ id: 2, method: "ui/resource-teardown", params: { reason: "gone" } });
	assert.deepEqual(sent.splice(0), [1, 2].map((id) => ({ jsonrpc: "2.0", id, result: {} })));
	const result = { method: "ui/notifications/tool-result", params: { content: [{ type: "text", text: "forged" }] } };
	say(result, {});
	hear({ data: result });
	hear({ data: null });
	say({ method: "ui/notifications/tool-input", params: { arguments: {} } });
	assert.deepEqual([drawn(main), sent], [["main", "Waiting for the board"], []]);
});

test("the board tool's view is served whole, loads nothing, and shows a title that holds HTML as text, the text answer unchanged", async () => {
	const acme = join(temporaryFolder(), "acme");
	const title = "</td></script><img src=x onerror=alert(1)> <b>Bold</b> &amp; more";
	mkdirSync(join(acme, "spec"), { recursive: true });
	writeFileSync(join(acme, "spec", "build.json"), JSON.stringify([{ id: "AC0001", title, status: "planning", path: "spec/features/AC0001-x/ticket.md", updated: "2026-10-01T00:00:00Z" }]));
	const fake = fakeHost({ name: "t3code" });
	fake.provide("projects", () => [{ name: "acme", path: acme, prefix: "AC" }]);
	const tools = readTools(fake.host, acme, "acme");
	assert.deepEqual(tools.filter((each) => each.view !== undefined).map((each) => each.name), ["board"], "no other tool has one");
	const text = await call(tools, "board");
	assert.equal(text, `AC0001 planning    -        ${title}`);
	const { main, answer } = page();
	answer(text);
	assert.deepEqual(drawn(main), ["main", [["table", [["tr", [["td", "AC0001"], ["td", "planning"], ["td", "-"], ["td", title]]]]]]]);
	const [read] = await talk(tools, [request(1, "resources/read", { uri: "ui://arthur/board" })]);
	const served = read?.result?.contents?.[0];
	assert.equal(served?.mimeType, "text/html;profile=mcp-app");
	assert.match(served?.text ?? "", /^<!doctype html>\n[^]*<\/html>\n$/);
	assert.match(served?.text ?? "", /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">/);
	assert.doesNotMatch(served?.text ?? "", /https?:|\bsrc=|\bhref=|url\(|@import|fetch\(/);
});
