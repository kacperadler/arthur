import { secretForms } from "./mcp-server.ts";

// What the texts of a hand-over (hand-over.ts) may hold, so that the owner approves the very words the worker reads and no text
// writes a part of the ticket that is not its own: docs/commands/mcp.md, "Refused".

// The texts of a call, by their arguments' names.
export type Texts = Readonly<Record<string, string>>;

// The most characters the texts of one call have together.
export const MOST = 20_000;
// The sections of a ticket, as the core's template has them.
export const SECTIONS = ["Description", "Goal", "Done means", "Scope", "Decisions"];
// Lines of the Goal that Arthur reads: EFFORT is orchestration's own (its src/plans.ts), held to it by test/t3-thread.test.ts.
const OWN = /^\s*(?:[-*+–]|\d+[.)])\s*\**(?:kind|plan)\**\s*:/im;
const EFFORT = /^(?:\s*(?:[\p{Pd}+•]|\*\s|\d+[.)])(?:\[x\]|[^\p{L}>])*effort(?!\p{L})|[^\p{L}>]*effort[\W_]*(?:[:=]|high\b))/iu;

// What can stand before a block of Markdown on its line: indents, quote marks, list marks.
const BEFORE = String.raw`^(?:[ \t>]|[-*+][ \t]|\d+[.)][ \t])*`;
const HEADING = new RegExp(`${BEFORE}#.*$`);
const FENCE = new RegExp(`(${BEFORE})(\`{3,}|~{3,})(.*)$`);
// What a viewer of Markdown (CommonMark, GitHub's tables, footnotes and formulas) leaves out or changes, outside code, so that the owner
// would approve words he did not see: first what starts a line, which no inline code comes before.
const BLOCKS: readonly (readonly [RegExp, string])[] = [
	[new RegExp(`${BEFORE}</?[a-z][a-z\\d-]*(?:[\\s/>]|$)`, "im"), "a line that starts with an HTML tag, which a viewer does not show; put code in backticks"],
	[new RegExp(`${BEFORE}\\[(?:\\\\.|[^\\]\\\\])*\\]:`, "ms"), "a line that starts with [...]:, the definition of a link or a footnote, which a viewer does not show there; word it another way"],
	[/^(?=.*-)(?=.*[|:])[-|: \t>]+$|\|.*\n[ \t>]*-+[ \t]*$/m, "a table, whose cells past its header's a viewer leaves out; use a list"],
];
// Inline code is a "\0" here: one inside a tag's attribute, an address or a formula is no code to a viewer.
const INLINE: readonly (readonly [RegExp, string])[] = [
	[/<\?|<![a-z[]|<\/?[a-z][a-z\d-]*(?:[\s/][^>]*)?>|<[a-z][^\s>]*\0|<[a-z][a-z\d-]*[\s/](?=[^>\0]*=\s*["'])[^>]*\0/i, "an HTML tag, which a viewer does not show; put code in backticks"],
	[/\]\(/, "a link or an image, whose address a viewer does not show; write the address itself"],
	[/&#(?:\d+|x[\da-f]+);/i, "a character written as its number; write the character itself"],
	[/\$\$|\$\0\$|\$(?!\s)[^$]*(?:\\[a-z]|%)[^$]*(?<!\s)\$(?!\d)/i, "a formula between dollar signs, which can hide words; put it in backticks"],
];

// Throws what is wrong with the texts of a call to `tool`, before anything is written.
export function checkTexts(tool: string, texts: Texts, secrets: readonly string[]): void {
	const size = Object.values(texts).reduce((sum, each) => sum + each.length, 0);
	if (size > MOST) throw new Error(`${tool}: ${size} characters in all, at most ${MOST}`);
	for (const [key, text] of Object.entries(texts)) {
		if (text === "" && key !== "scope_out") throw new Error(`${tool}: ${key} is empty`);
		// As Markdown reads a heading, so no text forges a section of the ticket, its Decisions above all.
		if (/^ {0,3}##[ \t]/m.test(text)) throw new Error(`${tool}: ${key}: a line starts with "## ", which starts a section of the ticket; use "### " or a list`);
		const hides = unshown(text);
		if (hides !== undefined) throw new Error(`${tool}: ${key} holds ${hides}`);
		if (secretForms(secrets).some((form) => text.includes(form))) throw new Error(`${tool}: ${key} holds a secret value Arthur knows; name its variable instead`);
		// The kind is an argument, `- Plan: yes` would start a plan job without the owner's word, and a misspelt `- Effort: high` refuses the worker.
		if (key === "goal" && (OWN.test(text) || text.split("\n").some((line) => EFFORT.test(line)))) throw new Error(`${tool}: goal: a list item starts with Kind: or Plan:, or a line opens with Effort, which Arthur reads as its own; give kind as the argument, and word the line another way`);
	}
}

// What in `text` the owner would not see as the worker reads it, if anything.
function unshown(text: string): string | undefined {
	// In code too: what is code to one viewer is none to another.
	if (text.includes("<!--")) return 'an HTML comment, "<!--", which a viewer does not show; leave it out';
	// But for the one that makes a sign an emoji.
	if (/[[\p{C}\p{DI}\u2028\u2029]--[\t\r\n\uFE0F]]/v.test(text)) return "a character that shows as nothing, such as a zero-width one; leave it out";
	const lines = unfenced(text.split(/\r\n?|\n/));
	if (typeof lines === "string") return lines;
	// The words of an underlined heading can stand on several lines before its underline.
	const named = lines.some((line, at) => {
		let words = HEADING.exec(line)?.[0] ?? "";
		if (/^[ \t>]*(?:=+|-+)[ \t]*$/.test(line)) for (let up = at; !isSection(words) && /[^ \t>]/.test(lines[up] ?? ""); up--) words = letters(`${lines[up]}${words}`);
		return isSection(words);
	});
	if (named) return `a heading with the name of a ticket's section (${SECTIONS.join(", ")}); word it another way`;
	const raw = lines.join("\n");
	// With a backtick left over, a code span may cross lines, so none is trusted to be code.
	const coded = raw.replace(/(?<!\\)(`+)(?!`)(.*?)(?<!`)\1(?!`)/g, "\0");
	const inline = coded.includes("`") ? raw : coded;
	return (BLOCKS.find(([pattern]) => pattern.test(raw)) ?? INLINE.find(([pattern]) => pattern.test(inline)))?.[1];
}

const letters = (words: string): string => words.toLowerCase().replace(/&\w+;|[^a-z]/g, "");
const isSection = (words: string): boolean => SECTIONS.some((name) => letters(name) === letters(words));

// The lines, each closed code fence as an empty one; else why a viewer could end a fence at another line than this does, or hide words of it.
function unfenced(lines: readonly string[]): string[] | string {
	let open: { readonly indent: string; readonly marks: string } | undefined;
	const out: string[] = [];
	for (const line of lines) {
		const [, indent = "", marks = "", info = ""] = FENCE.exec(line) ?? [];
		if (open !== undefined) {
			const closes = marks.startsWith(open.marks) && /^[ \t]*$/.test(info);
			if (closes ? indent !== open.indent : /[^ \t]/.test(line) && !line.startsWith(open.indent)) return "a code fence whose lines or end are not indented as its start is; indent them alike";
			if (closes) open = undefined;
		} else if (marks === "" || (marks.startsWith("`") && info.includes("`"))) {
			// Backticks after the backticks: inline code.
			out.push(line);
		} else {
			if (!/^ {0,3}$/.test(indent)) return "a code fence after a list mark, a quote mark, a tab or four spaces; start it on a line of its own, at most three spaces in";
			if (!/^[ \t]*(?!(?:mermaid|math|geojson|topojson|stl)\b)[\w+#]{0,12}[ \t]*$/i.test(info)) return "a code fence with more after its marks than a language's name of at most 12 characters, or one a viewer draws (mermaid, math, geojson, topojson, stl); put the words above it";
			open = { indent, marks };
			out.push("");
		}
	}
	return open === undefined ? out : "a code fence that is not closed; close it in the same text";
}
