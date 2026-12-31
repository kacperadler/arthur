import assert from "node:assert/strict";
import { test } from "node:test";
import { added, memberOf, placeAt, without } from "../src/json-members.ts";

// Where a member stands in a JSON text, and the text with one more or one less.

// The object of `text`, which opens it, and each member's name with its value as written.
function place(text: string) {
	const found = placeAt(text, 0);
	assert.ok(found, text);
	return found;
}
const written = (text: string) => place(text).members.map(({ name, value, end }) => [name, text.slice(value, end)]);

test("each member of the object alone is found, its value whole, whatever its strings and inner values hold", () => {
	const text = String.raw`{"a" : 1.50,"b\"{":"x: \"}, \\","c":[1, {"a": 2}, "]" ] , "\u0064" :{ "e": {}, "f": [] },"g":true }  {"h":1}`;
	assert.deepEqual(written(text), [["a", "1.50"], ['b"{', String.raw`"x: \"}, \\"`], ["c", '[1, {"a": 2}, "]" ]'], ["d", '{ "e": {}, "f": [] }'], ["g", "true"]]);
	const { open, close, members } = place(text);
	assert.deepEqual([open, text.slice(close)], [0, '}  {"h":1}']);
	assert.equal(text.slice(members[3]?.start, members[3]?.value), String.raw`"\u0064" :`);
	assert.deepEqual(written("{ }"), []);
	assert.deepEqual(placeAt('[{"a":1}]', 1)?.members.map(({ start, value, end }) => [start, value, end]), [[2, 6, 7]], "from where it opens");
	for (const other of ["[]", '"{}"', "1", "null", ""]) assert.equal(placeAt(other, 0), undefined, other);
});

test("of a key given twice the last is taken; one not there is undefined", () => {
	const twice = place('{"a":1,"b":2,"a":3}');
	assert.equal(memberOf(twice, "a"), twice.members[2]);
	assert.equal(memberOf(twice, "c"), undefined);
});

test("a member is added last and taken out from any place, the rest as it was", () => {
	assert.equal(added('{"a":1 }', place('{"a":1 }'), 'n"', { x: [1] }, 1), '{"a":1,\n  "n\\"": {\n    "x": [\n      1\n    ]\n  } }');
	assert.equal(added("{ }", place("{ }"), "n", 1, 2), '{\n    "n": 1\n  }');
	const text = '{ "a": 1, "b": [2] ,"c": 3 }';
	const left = ["a", "b", "c"].map((name) => {
		const from = place(text);
		const member = memberOf(from, name);
		assert.ok(member);
		return without(text, from, member);
	});
	assert.deepEqual(left, ['{ "b": [2] ,"c": 3 }', '{ "a": 1 ,"c": 3 }', '{ "a": 1, "b": [2] }']);
	const one = place('{ "a": 1 }');
	assert.equal(without('{ "a": 1 }', one, one.members[0] as (typeof one.members)[0]), "{}");
});
