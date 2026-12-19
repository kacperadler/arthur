import assert from "node:assert/strict";
import { test } from "node:test";
import { captions, chunks } from "../src/reel-captions.ts";

// A reel's captions: the chunks the voice's words fall into and the ASS file ffmpeg's `ass` filter draws. docs/commands/reel.md,
// "The sheet".

const w = (word: string, start: number, end: number) => ({ word, start, end });
// Words one after another, 0.1 s each with no pause between.
const said = (...words: string[]) => words.map((word, i) => w(word, i / 10, (i + 1) / 10));
const texts = (all: readonly { readonly word: string }[][]) => all.map((chunk) => chunk.map((each) => each.word).join(" "));

test("a chunk holds at most 3 words and 18 characters, braces and backslashes not counted; a longer word stands alone", () => {
	const rows: readonly [string, readonly { readonly word: string; readonly start: number; readonly end: number }[], readonly string[]][] = [
		["no words", [], []],
		["exactly 3 words, then a 4th starts the next", said("a", "b", "c", "d"), ["a b c", "d"]],
		["exactly 18 characters", said("abcdefgh", "abcdefghi"), ["abcdefgh abcdefghi"]],
		["19 characters", said("abcdefgh", "abcdefghij"), ["abcdefgh", "abcdefghij"]],
		["18 once ASS syntax is gone", said("{abcdefgh}", "abc\\defghi"), ["{abcdefgh} abc\\defghi"]],
		["Polish letters count one each", said("Żółta", "łódź", "płynie"), ["Żółta łódź płynie"]],
		["a word over 18 characters alone", said("abcdefghijklmnopqrstu", "a"), ["abcdefghijklmnopqrstu", "a"]],
	];
	for (const [about, words, expected] of rows) assert.deepEqual(texts(chunks(words)), expected, about);
});

test("a chunk ends at a sentence's end or a pause over 0.3 s, counted in milliseconds", () => {
	assert.deepEqual(texts(chunks(said("a.", "b!", "c?", "d…", 'e."', "f!»", "g,", "h"))), ["a.", "b!", "c?", "d…", 'e."', "f!»", "g, h"]);
	assert.deepEqual(texts(chunks(said("a»", "b", "c"))), ["a» b c"], "a quote mark alone ends no sentence");
	// 1.3 - 1 is 0.30000000000000004 in floating point: still a 0.3 s pause.
	assert.deepEqual(texts(chunks([w("a", 0.5, 1), w("b", 1.3, 1.5)])), ["a b"], "a 0.3 s pause");
	assert.deepEqual(texts(chunks([w("a", 0.5, 1), w("b", 1.31, 1.5)])), ["a", "b"], "a 0.31 s pause");
	assert.deepEqual(texts(chunks([w("a", 0.5, 1), w("b", 1.3004, 1.5)])), ["a b"], "0.3004 s is 300 ms");
	assert.deepEqual(texts(chunks([w("a", 0.5, 1), w("b", 1.3006, 1.5)])), ["a", "b"], "0.3006 s is 301 ms");
	assert.deepEqual(texts(chunks([w("a", 0, 0.6), w("b", 0.5, 1)])), ["a b"], "words that overlap");
});

const HEAD = [
	"[Script Info]",
	"ScriptType: v4.00+",
	"PlayResX: 1080",
	"PlayResY: 1920",
	"WrapStyle: 0",
	"ScaledBorderAndShadow: yes",
	"",
	"[V4+ Styles]",
	"Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
	"Style: Caption,Open Sans,76,&H0034AB12,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,0,2,130,130,400,1",
	"Style: Title,Open Sans,64,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,0,8,130,130,200,1",
	"",
	"[Events]",
	"Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
];

test("the ASS file: each word filled in the accent as it is said, titles at the top, ASS syntax stripped and Polish letters kept", () => {
	const words = [w("Żółta", 0.2, 0.5), w("łódź", 0.55, 0.8), w("płynie.", 0.85, 1.3), w("{Tu}", 1.35, 1.5), w("Ar\\thur", 1.6, 2)];
	const titles = [{ start: 0, end: 3, title: "Arthur: {nowy} \\N start" }, { start: 3, end: 3600 }, { start: 3600, end: 3725.5, title: "Koniec" }];
	assert.equal(
		captions(words, titles, "#12ab34", "Open Sans", true),
		[
			...HEAD,
			"Dialogue: 0,0:00:00.20,0:00:01.30,Caption,,0,0,0,,{\\k35}Żółta {\\k30}łódź {\\k45}płynie.",
			"Dialogue: 0,0:00:01.35,0:00:02.00,Caption,,0,0,0,,{\\k25}Tu {\\k40}Arthur",
			"Dialogue: 0,0:00:00.00,0:00:03.00,Title,,0,0,0,,Arthur: nowy N start",
			"Dialogue: 0,1:00:00.00,1:02:05.50,Title,,0,0,0,,Koniec",
			"",
		].join("\n"),
	);
	assert.equal(captions(words, titles.slice(0, 1), "#12ab34", "Open Sans", false), [...HEAD, "Dialogue: 0,0:00:00.00,0:00:03.00,Title,,0,0,0,,Arthur: nowy N start", ""].join("\n"), "captions none: the titles alone");
});

test("words that overlap fill for no time rather than a negative one; a word ending before it starts shows for no time", () => {
	const lines = captions([w("one", 0, 0.6), w("two", 0.7, 0.5), w("three", 0.5, 1)], [], "#FFCC00", "Montserrat", true).split("\n").slice(HEAD.length, -1);
	assert.deepEqual(lines, ["Dialogue: 0,0:00:00.00,0:00:01.00,Caption,,0,0,0,,{\\k70}one {\\k0}two {\\k50}three"]);
	const backwards = captions([w("one", 2, 1)], [], "#FFCC00", "Montserrat", true).split("\n").slice(HEAD.length, -1);
	assert.deepEqual(backwards, ["Dialogue: 0,0:00:02.00,0:00:02.00,Caption,,0,0,0,,{\\k0}one"]);
});
