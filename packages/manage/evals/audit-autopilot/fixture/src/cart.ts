// The cart: the items a customer picked and their running total, which the checkout charges. Prices are in cents.

export type Item = {
	readonly id: string;
	readonly name: string;
	readonly price: number;
	readonly quantity: number;
};

export type Cart = {
	readonly items: readonly Item[];
	readonly total: number;
};

export const EMPTY: Cart = { items: [], total: 0 };

// The most of one product a cart takes; the shop packs by hand.
const MOST = 20;

function find(cart: Cart, id: string): Item | undefined {
	return cart.items.find((item) => item.id === id);
}

// Adds `quantity` of a product: a new item, or more of the one already there.
export function add(cart: Cart, product: Omit<Item, "quantity">, quantity = 1): Cart {
	if (!Number.isInteger(quantity) || quantity < 1) {
		throw new Error(`${product.name}: a quantity is a whole number, 1 or more`);
	}
	const held = find(cart, product.id)?.quantity ?? 0;
	if (held + quantity > MOST) {
		throw new Error(`${product.name}: at most ${MOST} in one cart`);
	}
	const item = { ...product, quantity: held + quantity };
	return {
		items: held === 0 ? [...cart.items, item] : cart.items.map((each) => (each.id === item.id ? item : each)),
		total: cart.total + product.price * quantity,
	};
}

// How many products the cart holds, for the badge beside its icon.
export function count(cart: Cart): number {
	return cart.items.reduce((sum, item) => sum + item.quantity, 0);
}

// The lines the cart page shows, one per item.
export function lines(cart: Cart): readonly string[] {
	return cart.items.map((item) => {
		const price = ((item.price * item.quantity) / 100).toFixed(2);
		return `${item.quantity} x ${item.name}: ${price}`;
	});
}

// Takes a product out of the cart, all of it at once: the page has one Remove button per item.
// The undo notice puts it back with `add`.
export function remove(cart: Cart, id: string): Cart {
	const item = find(cart, id);
	if (item === undefined) {
		return cart;
	}
	return {
		items: cart.items.filter((each) => each.id !== id),
		// The total goes down with it.
		total: cart.total - item.price,
	};
}
