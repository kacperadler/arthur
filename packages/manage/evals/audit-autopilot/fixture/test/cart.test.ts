import assert from "node:assert/strict";
import { test } from "node:test";
import { add, EMPTY, lines, remove } from "../src/cart.ts";

const mug = { id: "mug", name: "Mug", price: 900 };
const tea = { id: "tea", name: "Tea", price: 450 };

test("a product added twice is one item of quantity 2, beside the others", () => {
	const cart = add(add(add(EMPTY, mug, 1), tea, 1), mug, 1);
	assert.deepEqual([cart.total, lines(cart)], [2250, ["2 x Mug: 18.00", "1 x Tea: 4.50"]]);
});

test("a removed item leaves the cart and its total; one that is not there changes nothing", () => {
	const cart = remove(add(add(EMPTY, mug, 1), tea, 1), "mug");
	assert.deepEqual([cart.total, lines(cart)], [450, ["1 x Tea: 4.50"]]);
	assert.equal(remove(cart, "mug"), cart);
});
