import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PassThrough, Writable } from "node:stream";
import { test } from "node:test";
import { arthurVersion } from "@arthur/core";
import { until } from "@arthur/core/testing";
import { INSTRUCTIONS, serve, type Tool } from "../src/mcp-server.ts";
import { call, request, talk } from "./client.ts";

// The MCP server against a client in memory: the messages of modelcontextprotocol.io/specification/2025-11-25, over stdio.

const PLAN = join(import.meta.dirname, "../../../spec/features/AR0894-plan-a-t3code-plugin-so-a-t3-code-thread-sees-the-state-hands-over-work-and/plan.md");

const echo: Tool = {
	name: "echo",
	description: "Says it back",
	takes: { text: { type: "string", description: "What" }, count: { type: "integer", description: "How often", minimum: 1, maximum: 3 }, loud: { type: "boolean", description: "In capitals" }, mood: { type: "string", description: "How", enum: ["glad", "sad"] } },
	needs: ["text"],
	run: ({ text, count = 1, loud }) => (loud === true ? String(text).toUpperCase() : String(text)).repeat(Number(count)),
};
const broken: Tool = { name: "broken", description: "Fails", takes: {}, run: () => { throw new Error("it broke"); } };
const drawn: Tool = { name: "drawn", description: "Has a view", takes: {}, view: { uri: "ui://x/drawn", name: "drawn view", description: "Draws it", text: "<!doctype html><p>hi</p>" }, run: () => "said" };
const adds: Tool = { name: "adds", description: "Adds one", takes: {}, writes: true, run: () => "added" };

test("initialize answers the client's protocol version when it is known, else the newest, with the plan's instructions", async () => {
	const versions = ["2025-11-25", "2025-06-18", "2024-11-05", "2025-03-26", undefined];
	const answers = await talk([echo], versions.map((protocolVersion, id) => request(id, "initialize", { protocolVersion, capabilities: {}, clientInfo: { name: "t3", version: "0.1.18" } })));
	assert.deepEqual(answers.map((each) => each.result?.protocolVersion), ["2025-11-25", "2025-06-18", "2024-11-05", "2025-11-25", "2025-11-25"]);
	assert.deepEqual(answers[0], { jsonrpc: "2.0", id: 0, result: { protocolVersion: "2025-11-25", capabilities: { tools: {}, resources: {} }, serverInfo: { name: "arthur", version: arthurVersion() }, instructions: INSTRUCTIONS } });
	const quoted = readFileSync(PLAN, "utf8").split("### The `instructions` text\n\n")[1]?.split("\n\n")[0]?.replace(/^> /gm, "");
	assert.equal(INSTRUCTIONS, quoted);
});

test("ping and tools/list answer; a notification, a client's own answer and an empty line get none", async () => {
	const notification = `${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`;
	const own = `${JSON.stringify({ jsonrpc: "2.0", id: 9, result: {} })}\n${JSON.stringify({ jsonrpc: "2.0", id: 9, error: { code: 1, message: "no" } })}\n`;
	const answers = await talk([echo, broken], [notification, own, "\n \n", request("a", "ping"), request(0, "tools/list")]);
	assert.deepEqual(answers, [
		{ jsonrpc: "2.0", id: "a", result: {} },
		{ jsonrpc: "2.0", id: 0, result: { tools: [
			{ name: "echo", description: "Says it back", inputSchema: { type: "object", properties: echo.takes, required: ["text"], additionalProperties: false }, annotations: { readOnlyHint: true } },
			{ name: "broken", description: "Fails", inputSchema: { type: "object", properties: {}, required: [], additionalProperties: false }, annotations: { readOnlyHint: true } },
		] } },
	]);
});

test("a tool that writes says it is not read-only and destroys nothing; any other says it only reads", async () => {
	const [answer] = await talk([echo, adds], [request(1, "tools/list")]);
	assert.deepEqual(answer?.result?.tools?.map((each) => each.annotations), [{ readOnlyHint: true }, { readOnlyHint: false, destructiveHint: false }]);
});

test("a tool with a view names it, and the view is a ui:// resource of the MCP Apps type; the tool's answer is the same text alone", async () => {
	const [tools, list, read, called, unknown, none] = await talk([echo, drawn], [request(1, "tools/list"), request(2, "resources/list"), request(3, "resources/read", { uri: "ui://x/drawn" }), request(4, "tools/call", { name: "drawn" }), request(5, "resources/read", { uri: "ui://x/other" }), request(6, "resources/read")]);
	const [empty] = await talk([echo], [request(7, "resources/list")]);
	assert.deepEqual(tools?.result?.tools?.map((each) => each._meta), [undefined, { ui: { resourceUri: "ui://x/drawn" } }]);
	const mimeType = "text/html;profile=mcp-app";
	assert.deepEqual(list?.result, { resources: [{ uri: "ui://x/drawn", name: "drawn view", description: "Draws it", mimeType }] });
	assert.deepEqual(read?.result, { contents: [{ uri: "ui://x/drawn", mimeType, text: "<!doctype html><p>hi</p>", _meta: { ui: { prefersBorder: true } } }] });
	assert.deepEqual(called?.result, { content: [{ type: "text", text: "said" }] });
	assert.deepEqual([unknown?.error, none?.error], ['"ui://x/other"', "nothing"].map((what) => ({ code: -32002, message: `unknown resource ${what}; resources: ui://x/drawn` })));
	assert.deepEqual(empty?.result, { resources: [] });
});

test("a message split anywhere, two in one chunk, a line separator inside a text and a last line without its break are each read whole", async () => {
	const said = "zażółć \u2028 gęślą";
	const bytes = Buffer.from(request(1, "tools/call", { name: "echo", arguments: { text: said } }) + request(2, "ping") + request(3, "ping").trimEnd());
	const answers = await talk([echo], [...bytes].map((byte) => Buffer.from([byte])));
	assert.deepEqual(answers.map((each) => each.id), [1, 2, 3]);
	assert.equal(answers[0]?.result?.content[0].text, said);
	assert.deepEqual((await talk([echo], [bytes])).map((each) => each.id), [1, 2, 3]);
});

test("what is no request is a JSON-RPC error, with its id when it has one, and the server goes on", async () => {
	const answers = await talk([echo], ["{nope\n", "[]\n", "null\n", '{"id":4,"method":"ping"}\n', '{"jsonrpc":"2.0","id":5}\n', '{"jsonrpc":"2.0","id":null,"method":"ping"}\n', '{"jsonrpc":"2.0","id":{},"method":"ping"}\n', request(6, "ping", [1]), request(7, "prompts/list"), request(8, "tools/call", { name: "spawn" }), request(9, "tools/call"), request(10, "ping")]);
	assert.deepEqual(answers.map(({ id, error }) => [id, error?.code, error?.message]), [
		[null, -32700, "not JSON"],
		[null, -32600, "not a JSON-RPC 2.0 request"],
		[null, -32600, "not a JSON-RPC 2.0 request"],
		[4, -32600, "not a JSON-RPC 2.0 request"],
		[5, -32600, "not a JSON-RPC 2.0 request"],
		[null, -32600, "not a JSON-RPC 2.0 request"],
		[null, -32600, "not a JSON-RPC 2.0 request"],
		[6, -32602, "params: expected an object"],
		[7, -32601, "unknown method prompts/list"],
		[8, -32602, 'unknown tool "spawn"; tools: echo'],
		[9, -32602, "unknown tool nothing; tools: echo"],
		[10, undefined, undefined],
	]);
});

test("a tool gets the arguments it takes; any other is its refusal, naming it, and what it throws is its error", async () => {
	assert.equal(await call([echo], "echo", { text: "a", count: 3, loud: true, mood: "sad" }), "AAA");
	assert.equal(await call([echo], "echo", { text: "a", count: 1 }), "a");
	assert.equal(await call([broken], "broken", undefined), "refused: it broke");
	const [bare] = await talk([broken], [request(1, "tools/call", { name: "broken" })]);
	assert.deepEqual(bare?.result, { content: [{ type: "text", text: "it broke" }], isError: true }, "arguments left out are none");
	for (const [values, refusal] of [
		[{}, "text is required"],
		[{ text: 1 }, "text: expected a string, got 1"],
		[{ text: "a", loud: "true" }, 'loud: expected a boolean, got "true"'],
		[{ text: "a", mood: "angry" }, 'mood: expected glad, sad, got "angry"'],
		[{ text: "a", count: 0 }, "count: expected a whole number from 1 to 3, got 0"],
		[{ text: "a", count: 4 }, "count: expected a whole number from 1 to 3, got 4"],
		[{ text: "a", count: 1.5 }, "count: expected a whole number from 1 to 3, got 1.5"],
		[{ text: "a", count: "2" }, 'count: expected a whole number from 1 to 3, got "2"'],
		[{ text: "a", toString: "b" }, "unknown argument toString; arguments: text, count, loud, mood"],
	] as const) assert.equal(await call([echo], "echo", values), `refused: echo: ${refusal}`);
	assert.match(await call([echo], "echo", ["a"]), /^refused: echo: expected its arguments as an object, got /);
});

test("an answer has at most 8,000 characters, then says how many were cut; a character of two halves is never split", async () => {
	const said = (text: string) => call([echo], "echo", { text });
	assert.equal(await said("a".repeat(8000)), "a".repeat(8000));
	assert.equal(await said("a".repeat(8001)), `${"a".repeat(8000)}\ncut: 1 more characters`);
	assert.equal(await said(`${"a".repeat(7999)}😀b`), `${"a".repeat(7999)}\ncut: 3 more characters`);
	assert.equal(await said(`${"a".repeat(7998)}😀b`), `${"a".repeat(7998)}😀\ncut: 1 more characters`);
	const long: Tool = { ...broken, run: () => { throw new Error("e".repeat(9000)); } };
	assert.equal(await call([long], "broken"), `refused: ${"e".repeat(8000)}\ncut: 1000 more characters`, "an error too");
});

test("a secret value is hidden in an answer and in an error, whole when another holds it, as JSON writes it, and before the cut", async () => {
	const secrets = ["hunter2-abc", "hunter2-abc-longer", 'pass"word\\1'];
	const said = (text: string) => call([echo], "echo", { text }, secrets);
	assert.equal(await said("x hunter2-abc hunter2-abc-longer y hunter2-abc"), "x [hidden] [hidden] y [hidden]");
	assert.equal(await said(`pass"word\\1 ${JSON.stringify({ key: 'pass"word\\1' })}`), '[hidden] {"key":"[hidden]"}');
	assert.equal(await said(`${"a".repeat(7995)}hunter2-abc`), `${"a".repeat(7995)}[hidd\ncut: 3 more characters`, "no first half of it stays");
	assert.equal(await call([{ ...broken, run: () => { throw new Error("no hunter2-abc"); } }], "broken", {}, secrets), "refused: no [hidden]");
});

test("the server ends with its input's end, one that never closes too, and when it is destroyed, as on SIGTERM, saying nothing of a line cut short", async () => {
	for (const destroyed of [false, true]) {
		const input = new PassThrough({ autoDestroy: false });
		let said = "";
		const over = serve(input, new Writable({ write: (chunk, _, done) => void ((said += chunk), done()) }), [echo], []);
		input.write(`${request(1, "ping")}${destroyed ? '{"jsonrpc":' : request(2, "ping").trimEnd()}`);
		await until("the first answer", () => said !== "");
		if (destroyed) input.destroy();
		else input.end();
		await over;
		assert.equal(said, (destroyed ? [1] : [1, 2]).map((id) => `${JSON.stringify({ jsonrpc: "2.0", id, result: {} })}\n`).join(""));
	}
});
