// One member of a JSON text added or taken out in place, every other byte as it was. Parsed and written again, a key like "1"
// would move first and a long number would be rounded. The text is valid JSON: the caller parsed it.

// Where a member stands: its key from `start`, its value from `value` to `end`.
export type Member = { readonly name: string; readonly start: number; readonly value: number; end: number };
export type Place = { readonly open: number; readonly members: readonly Member[]; readonly close: number };

// The object that opens at `open`; undefined when another value stands there.
export function placeAt(text: string, open: number): Place | undefined {
	if (text[open] !== "{") return undefined;
	const members: Member[] = [];
	let depth = 0;
	// A key with its colon, another string, or one character of anything else but a comma.
	for (const { 0: token, 1: key, index } of text.slice(open).matchAll(/("(?:[^"\\]|\\.)*")\s*:\s*|"(?:[^"\\]|\\.)*"|[^\s,]/g)) {
		const end = open + index + token.length;
		if (key !== undefined && depth === 1) members.push({ name: JSON.parse(key), start: open + index, value: end, end });
		if (token === "{" || token === "[") depth++;
		if (token === "}" || token === "]") depth--;
		if (depth === 0) return { open, members, close: open + index };
		const last = members.at(-1);
		if (last !== undefined) last.end = end;
	}
}

// Of a key given twice the last counts, as for JSON.parse.
export const memberOf = ({ members }: Place, name: string): Member | undefined => members.findLast((each) => each.name === name);

// A value two spaces a level, as T3 Code writes it, for a member `depth` levels deep.
export const shown = (value: unknown, depth: number): string => JSON.stringify(value, null, 2).replaceAll("\n", `\n${"  ".repeat(depth)}`);

export function added(text: string, { open, members, close }: Place, name: string, value: unknown, depth: number): string {
	const member = `\n${"  ".repeat(depth)}${JSON.stringify(name)}: ${shown(value, depth)}`;
	const last = members.at(-1);
	if (last !== undefined) return `${text.slice(0, last.end)},${member}${text.slice(last.end)}`;
	return `${text.slice(0, open + 1)}${member}\n${"  ".repeat(depth - 1)}${text.slice(close)}`;
}

export function without(text: string, { open, members, close }: Place, entry: Member): string {
	const at = members.indexOf(entry);
	const [before, after] = [members[at - 1], members[at + 1]];
	const [from, to] = before ? [before.end, entry.end] : after ? [entry.start, after.start] : [open + 1, close];
	return `${text.slice(0, from)}${text.slice(to)}`;
}
