import assert from "node:assert/strict";
import { test } from "node:test";
import { add, count, EMPTY, lines, remove } from "../src/cart.ts";

const mug = { id: "mug", name: "Mug", price: 900 };
const tea = { id: "tea", name: "Tea", price: 450 };

test("a product added twice is one item of quantity 2", () => {
	const cart = add(add(EMPTY, mug), mug);
	assert.deepEqual([count(cart), cart.total, lines(cart)], [2, 1800, ["2 x Mug: 18.00"]]);
});

test("a removed item leaves the cart and its total", () => {
	const cart = remove(add(add(EMPTY, mug), tea), "mug");
	assert.deepEqual([count(cart), cart.total], [1, 450]);
});
