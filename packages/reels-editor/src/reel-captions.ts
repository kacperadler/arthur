import type { Word } from "./reel-voice.ts";

// A reel's captions (AR0819, T4 of AR0815's plan): an ASS file ffmpeg's `ass` filter draws on the 1080x1920 film. The voice's
// words in chunks read at a glance, each word filled in the accent colour as it is said (`\k`), and each scene's title at the
// top. docs/commands/reel.md, "The sheet".

export type Titled = { readonly start: number; readonly end: number; readonly title?: string };

// The studio's rules: a chunk holds at most 3 words and 18 characters, and a new one starts after a sentence's end or a pause
// over 0.3 s, counted in whole milliseconds so that a float's last digit never turns 0.3 s into a pause.
const WORDS = 3;
const CHARACTERS = 18;
const PAUSE_MS = 300;
const SENTENCE_END = /[.!?…]["'”»)]*$/;

// What ASS reads as an override block or an escape goes; every other letter, Polish ones too, stays.
const plain = (text: string) => text.replace(/[{}\\]/g, "");
const centiseconds = (seconds: number) => Math.round(seconds * 100);
const two = (value: number) => String(value).padStart(2, "0");
const at = (seconds: number) => {
	const cs = centiseconds(seconds);
	return `${Math.floor(cs / 360000)}:${two(Math.floor(cs / 6000) % 60)}:${two(Math.floor(cs / 100) % 60)}.${two(cs % 100)}`;
};

export function chunks(words: readonly Word[]): Word[][] {
	const all: Word[][] = [];
	for (const [index, word] of words.entries()) {
		const [chunk, last] = [all.at(-1), words[index - 1]];
		const characters = chunk === undefined ? 0 : [...chunk, word].map((each) => plain(each.word)).join(" ").length;
		const pause = last !== undefined && Math.round((word.start - last.end) * 1000) > PAUSE_MS;
		if (chunk === undefined || chunk.length === WORDS || characters > CHARACTERS || SENTENCE_END.test(last?.word ?? "") || pause) all.push([word]);
		else chunk.push(word);
	}
	return all;
}

// The ASS file: a Caption style above the bottom fifth, a Title style at the top, both inside 130 px side margins; with `fill`,
// one line per chunk, each word white until its time, then the accent (`#RRGGBB`, which ASS writes as &H00BBGGRR).
export function captions(words: readonly Word[], titles: readonly Titled[], accent: string, font: string, fill: boolean): string {
	const colour = `&H00${accent.slice(5, 7)}${accent.slice(3, 5)}${accent.slice(1, 3)}`.toUpperCase();
	const style = (name: string, size: number, primary: string, alignment: number, margin: number) =>
		`Style: ${name},${font},${size},${primary},&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,0,${alignment},130,130,${margin},1`;
	const line = (start: number, end: number, name: string, text: string) => `Dialogue: 0,${at(start)},${at(Math.max(start, end))},${name},,0,0,0,,${text}`;
	const filled = (chunk: readonly Word[]) => {
		const start = chunk[0]?.start ?? 0;
		// Each word lasts until the next one starts, the last until it ends; counted from the chunk's start so no rounding adds up.
		const text = chunk.map((word, i) => `{\\k${Math.max(0, centiseconds((chunk[i + 1]?.start ?? word.end) - start) - centiseconds(word.start - start))}}${plain(word.word)}`);
		return line(start, chunk.at(-1)?.end ?? start, "Caption", text.join(" "));
	};
	return [
		"[Script Info]",
		"ScriptType: v4.00+",
		"PlayResX: 1080",
		"PlayResY: 1920",
		"WrapStyle: 0",
		"ScaledBorderAndShadow: yes",
		"",
		"[V4+ Styles]",
		"Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
		style("Caption", 76, colour, 2, 400),
		style("Title", 64, "&H00FFFFFF", 8, 200),
		"",
		"[Events]",
		"Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
		...(fill ? chunks(words).map(filled) : []),
		...titles.flatMap((each) => (each.title === undefined ? [] : [line(each.start, each.end, "Title", plain(each.title))])),
		"",
	].join("\n");
}
