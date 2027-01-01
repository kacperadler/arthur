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

export const EMPTY: Cart = {
	items: [],
	total: 0,
};

function find(cart: Cart, id: string): Item | undefined {
	return cart.items.find((item) => item.id === id);
}

// Adds `quantity` of a product: a new item, or more of the one already there.
export function add(cart: Cart, product: Omit<Item, "quantity">, quantity: number): Cart {
	const held = find(cart, product.id);
	const total = cart.total + product.price * quantity;
	if (held === undefined) {
		return {
			items: [...cart.items, { ...product, quantity }],
			total,
		};
	}
	const more = { ...held, quantity: held.quantity + quantity };
	return {
		items: cart.items.map((item) => (item === held ? more : item)),
		total,
	};
}

// The lines the cart page shows, one per item.
export function lines(cart: Cart): readonly string[] {
	return cart.items.map((item) => {
		const price = ((item.price * item.quantity) / 100).toFixed(2);
		return `${item.quantity} x ${item.name}: ${price}`;
	});
}

// Takes a product out of the cart.
//
// The page has one Remove button per item, so all of its quantity goes at once.
// The undo notice puts it back with `add`.
export function remove(
	cart: Cart,
	id: string,
): Cart {
	const item = find(cart, id);
	if (item === undefined) {
		return cart;
	}
	return {
		items: cart.items.filter((each) => each !== item),
		total: cart.total - item.price,
	};
}
