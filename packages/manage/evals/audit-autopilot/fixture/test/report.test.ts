import assert from "node:assert/strict";
import { test } from "node:test";
import { report } from "../src/report.ts";

test("the report sums each product's sales, then all of them", () => {
	const sales = [{ product: "Tea", amount: 450 }, { product: "Mug", amount: 900 }, { product: "Tea", amount: 100 }];
	assert.equal(report(sales), "Sales of Shop\nMug: 9.00 EUR\nTea: 5.50 EUR\nTotal: 14.50 EUR");
});
