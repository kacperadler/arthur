# SH0003 - Retry a failed payment

```json
{
  "id": "SH0003",
  "title": "Retry a failed payment",
  "date": "2026-10-20"
}
```

## Description

A payment the bank refuses for a moment is tried once more before the customer sees an error.

## Goal

Fewer carts lost at the last step.

- Kind: feat

## Done means

- A payment that fails once and then goes in shows no error; `test/checkout.test.ts` covers it.

## Scope

In:
- `src/checkout.ts`: the retry.

## Decisions

- 2026-10-20: The owner approved it.
