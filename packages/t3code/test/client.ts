import { Readable, Writable } from "node:stream";
import { serve, type Tool } from "../src/mcp-server.ts";

// An MCP client of the tests: what the server writes, a line each, for what it reads.

// A result's fields as the methods asked here fill them: `initialize` the version, `tools/list` and `resources/read` their
// lists, `tools/call` the rest.
type Listed = { readonly tools?: readonly { readonly _meta?: unknown; readonly annotations?: unknown }[]; readonly contents?: readonly { readonly mimeType: string; readonly text: string }[] };
export type Result = Listed & { readonly protocolVersion?: string; readonly content: readonly [{ readonly type: string; readonly text: string }]; readonly isError?: boolean };
export type Answer = { readonly jsonrpc: string; readonly id: unknown; readonly result?: Result; readonly error?: { readonly code: number; readonly message: string } };

// `chunks` as they arrive on the server's stdin.
export async function talk(tools: readonly Tool[], chunks: readonly (string | Buffer)[], secrets: readonly string[] = []): Promise<Answer[]> {
	let said = "";
	const output = new Writable({ write: (chunk, _, done) => void ((said += chunk), done()) });
	await serve(Readable.from(chunks, { objectMode: false }), output, tools, secrets);
	return said.split("\n").slice(0, -1).map((line) => JSON.parse(line));
}

export const request = (id: unknown, method: string, params?: unknown): string => `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`;

// One call of a tool: its text, after `refused: ` when it is the tool's error.
export async function call(tools: readonly Tool[], name: string, values: unknown = {}, secrets: readonly string[] = []): Promise<string> {
	const [answer] = await talk(tools, [request(1, "tools/call", { name, arguments: values })], secrets);
	return `${answer?.result?.isError ? "refused: " : ""}${answer?.result?.content[0].text}`;
}
