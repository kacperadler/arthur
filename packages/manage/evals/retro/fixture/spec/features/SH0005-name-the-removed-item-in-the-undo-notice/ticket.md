# SH0005 - Name the removed item in the undo notice

```json
{
  "id": "SH0005",
  "title": "Name the removed item in the undo notice",
  "date": "2026-10-20"
}
```

## Description

The notice after an item is removed says which one, so a customer undoes the right removal.

## Goal

A removal by mistake is seen at once.

- Kind: feat

## Done means

- The notice reads `Mug removed. Undo`; `test/cart.test.ts` covers it.

## Scope

In:
- `src/cart-page.ts`: the notice.

## Decisions

- 2026-10-20: The owner approved it.
