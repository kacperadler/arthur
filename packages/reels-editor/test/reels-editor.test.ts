import assert from "node:assert/strict";
import { test } from "node:test";
import { fakeHost } from "@arthur/core/testing";
import { checkOptions, reelsEditor } from "../src/reels-editor.ts";

// The reels-editor plugin against the fake host. docs/reels-editor.md.

test("reels-editor sets up on the fake host and refuses an option it does not know", async () => {
	await fakeHost({ name: "reels-editor" }).setup(reelsEditor());
	assert.deepEqual(checkOptions({ nope: 1 }), [{ path: "nope", problem: "unknown option; reels-editor has no options but enabled" }]);
});
