import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { REPLAYS, type Replay } from "../src/replay-set.ts";

// The set of `arthur review-replay` against the reviews it stands for, as this repository files them, against its doc page, and
// against other wordings of each finding.

const REPOSITORY = join(import.meta.dirname, "..", "..", "..");
const review = (ticket: string) => readFileSync(join(REPOSITORY, globSync(`spec/features/${ticket}-*/review-1.md`, { cwd: REPOSITORY })[0] ?? ""), "utf8");
const names = (ticket: string, message: string) => REPLAYS.find((each) => each.ticket === ticket)?.words.every((word) => word.test(message));

test("the set is the plan's ten commits, each as its first review judged it, its words naming that review's finding and no other's", () => {
	const kinds = (expected: Replay["expected"]) => REPLAYS.filter((each) => each.expected === expected).map((each) => each.ticket);
	assert.deepEqual(kinds("wrong behaviour"), ["AR0792", "AR0800", "AR0807", "AR0811", "AR0833", "AR0840"]);
	assert.deepEqual(kinds("missing test"), ["AR0834", "AR0879"]);
	assert.deepEqual(kinds("PASS"), ["AR0885", "AR0860"]);
	const page = readFileSync(new URL("../docs/commands/review-replay.md", import.meta.url), "utf8").replaceAll("`", "");
	for (const { ticket, commit, main, expected, finding, words } of REPLAYS) {
		const text = review(ticket);
		assert.match(main, /^[0-9a-f]{40}$/);
		assert.equal(/^- Commit reviewed: (.*)$/m.exec(text)?.[1], commit, ticket);
		assert.equal(/^- Verdict: (.*)$/m.exec(text)?.[1], expected === "PASS" ? "PASS" : "FAIL", ticket);
		assert.ok(page.includes(`| ${ticket} | ${commit.slice(0, 7)} | ${expected === "PASS" ? "PASS | |" : `FAIL, ${expected} | ${finding} |`}\n`), `${ticket}'s row in the doc page`);
		assert.equal(words.length === 0, expected === "PASS", ticket);
		if (words.length === 0) continue;
		const naming = REPLAYS.filter((each) => names(ticket, review(each.ticket).split("\n## Notes")[0] ?? "")).map((each) => each.ticket);
		assert.deepEqual(naming, [ticket], `the words of ${ticket}`);
	}
});

test("each finding is named in other words too, and not by its file or its symptom alone", () => {
	for (const [ticket, file, symptoms] of [
		["AR0792", ["`AGENT_NAME`", "sessions.ts:25"], ["a trailing dash", "the name `x-`", "a--b"]],
		["AR0800", ["ads-commands.ts:53"], ["an infinite read", "it can loop", "reads forever", "an endless read", "it never ends", "it never stops", "an unbounded read"]],
		["AR0807", ["strays.ts:20"], ["a duplicate key", "a reformat", "changed formatting", "changed whitespace"]],
		["AR0811", ["job-control.ts:138"], ["a spend that throws", "when it throws in the spend"]],
		["AR0833", ["umami-api.ts:36, a control character", "umami-api.ts:36, a control-character"], ["in the key", "in the token"]],
		["AR0840", ["meta-ads.ts:60, control characters", "meta-ads.ts:60, control-character text"], ["an empty phrase", "a blank phrase"]],
		["AR0834", ["umami-command.ts:103", "umami-range.ts:19"], ["the minutes", "a minute", "the bounce rate", "from today on"]],
		["AR0879", ["No test"], ["U+007F", "\\x7f", "DEL", "the upper limit", "the upper bound", "the upper end"]],
	] as const) {
		for (const where of file) for (const what of symptoms) assert.equal(names(ticket, `${where}: ${what}`), true, `${ticket}: ${where}: ${what}`);
		for (const alone of [...file, ...symptoms]) assert.equal(names(ticket, alone), false, `${ticket}: ${alone}`);
	}
	assert.equal(names("AR0833", "umami-api.ts:36: the key"), false);
	assert.equal(names("AR0840", "meta-ads.ts:60: a blank phrase"), false);
});
