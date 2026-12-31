import type { View } from "./mcp-server.ts";

// The board as an MCP App (MCP Apps, specification 2026-01-26): one static page a host shows in a sandboxed frame. It holds no
// ticket: the host hands it the `board` tool's answer, the text every client gets, and its own policy lets it load nothing.
// Whatever comes from the board goes in as `textContent`, so HTML in a title stays text. docs/commands/mcp.md, "The board view".

const PAGE = String.raw`<!doctype html>
<html lang="en">
<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
<title>Arthur board</title>
<style>
:root { color-scheme: light dark }
body { margin: 12px; color: var(--color-text-primary, CanvasText); font: 13px/1.5 var(--font-sans, system-ui, sans-serif) }
table { border-collapse: collapse }
td { padding: 3px 14px 3px 0px; vertical-align: top; white-space: nowrap }
td:first-child { font-family: var(--font-mono, monospace) }
td:last-child { white-space: normal; overflow-wrap: anywhere }
p { margin: 6px 0px; color: var(--color-text-secondary, light-dark(dimgray, darkgray)); overflow-wrap: anywhere }
</style>
</head>
<body>
<main>Waiting for the board</main>
<script>
const root = document.documentElement;
const main = document.querySelector("main");
const post = (message) => parent.postMessage({ jsonrpc: "2.0", ...message }, "*");
const add = (to, tag, text) => {
	const made = document.createElement(tag);
	made.textContent = text;
	to.append(made);
	return made;
};
// A ticket's line is a row: id, status, kind, title. Any other, such as the count of the rest or a refusal, stays a line.
const show = (text) => {
	main.replaceChildren();
	const table = add(main, "table", "");
	for (const line of text.split("\n")) {
		const ticket = /^([A-Z]+\d+) (\S+) +(\S+) +(.*)$/.exec(line);
		if (ticket === null) add(main, "p", line);
		else {
			const row = add(table, "tr", "");
			for (const cell of ticket.slice(1)) add(row, "td", cell);
		}
	}
};
const adopt = ({ theme, styles } = {}) => {
	if (theme) root.style.colorScheme = theme;
	for (const [name, value] of Object.entries(styles?.variables ?? {})) root.style.setProperty(name, value ?? "");
};
const measure = () => {
	const { width, height } = root.getBoundingClientRect();
	post({ method: "ui/notifications/size-changed", params: { width: Math.ceil(width), height: Math.ceil(height) } });
};
addEventListener("message", ({ source, data }) => {
	if (source !== parent || data?.jsonrpc !== "2.0") return;
	const { id, method, params, result } = data;
	if (method === undefined && id === "hello" && result) {
		adopt(result.hostContext);
		post({ method: "ui/notifications/initialized", params: {} });
		new ResizeObserver(measure).observe(root);
	}
	if (method === "ui/notifications/host-context-changed") adopt(params);
	if (method === "ui/notifications/tool-result") show(params.content.map((part) => part.text).join("\n"));
	if (method === "ui/notifications/tool-cancelled") show("The call was cancelled");
	if (method === "ping" || method === "ui/resource-teardown") post({ id, result: {} });
});
const hello = { protocolVersion: "2026-01-26", appInfo: { name: "arthur-board", version: "1.0.0" }, appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] } };
post({ id: "hello", method: "ui/initialize", params: hello });
</script>
</body>
</html>
`;

export const BOARD_VIEW: View = { uri: "ui://arthur/board", name: "board", description: "A project's ticket board as a table", text: PAGE };
