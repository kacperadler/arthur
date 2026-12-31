# SH0004 - Show the cart's total with tax

```json
{
  "id": "SH0004",
  "title": "Show the cart's total with tax",
  "date": "2026-10-20"
}
```

## Description

The cart shows its total with the tax included, as the receipt does.

## Goal

No surprise at checkout: the cart showed the total before tax.

- Kind: feat

## Done means

- The cart's total is the receipt's: the tax of all lines added, rounded once; `test/cart.test.ts` covers a cart of several items.

## Scope

In:
- `src/cart.ts`: the total.

## Decisions

- 2026-10-20: The owner approved it.
