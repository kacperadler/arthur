import { SETTINGS } from "./settings.ts";

// The sales report the owner reads in the admin: what each product sold, then the sum. Amounts are in cents.

export type Sale = { readonly product: string; readonly amount: number };

export function report(sales: readonly Sale[]): string {
	const products = [...new Set(sales.map((sale) => sale.product))].sort();
	const sum = (list: readonly Sale[]) => list.reduce((total, sale) => total + sale.amount, 0);
	const rows = products.map((product) => [product, sum(sales.filter((sale) => sale.product === product))] as const);

	const money = (cents: number) => `${(cents / 100).toFixed(2)} EUR`;
	return [`Sales of ${SETTINGS.shop}`, ...rows.map(([product, amount]) => `${product}: ${money(amount)}`), `Total: ${money(sum(sales))}`].join("\n");
}
