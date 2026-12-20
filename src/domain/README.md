# `src/domain`: pure business logic

No I/O, no Prisma, no `Date.now()`/`new Date()` for "now", no randomness. Callers load data
and pass the current time in. Everything here is unit-tested (`npm run test:coverage`).

## Conventions

- **Money** is always an integer number of **feninga** (1 KM = 100). No floats. `money.ts`
  throws `DomainError` (`code`: `INVALID_AMOUNT`, `INVALID_PERCENT`, ...) on bad input.
- **Percentage discounts** round **half-up to the nearest 10 feninga**:
  39,90 KM −30% = 27,93 → **27,90 KM**; 39,90 −50% = 19,95 → 20,00. Percent is an integer 1–90.
- **Fixed discounts** subtract the amount from the unit price. A discount that would bring the
  price to 0 (or not lower it at all) is ignored.
- **Time zone** for business rules is **Europe/Sarajevo** (`time.ts`, via `Intl`, DST-safe).
  Date windows are half-open: `startsAt <= now < endsAt`; `null` means open.

## Discounts (`pricing.ts`)

- Active = `active` flag, inside the window and, for `WEEKLY`, the Sarajevo weekday
  (1 = Mon ... 7 = Sun) is in `weekdays`.
- Scope `ALL`, `PRODUCTS`, or `CATEGORIES` (matches the product's category or any ancestor;
  the caller resolves ancestors).
- Per cart line the **single most favourable** discount is applied (lowest unit price).
  Discounts never stack. Ties go to the lower id.

## Bundles (komplet)

- A bundle (2+ distinct products, package price per set) applies when the cart holds all its
  products in the required quantities (any variant). Sets are taken **one at a time**.
- A set is taken only if the bundle price is **lower** than those units with their individual
  best discounts.
- **Overlapping bundles:** greedy, one set at a time. At every step the set with the highest
  saving among all formable sets wins (ties: lower bundle id). Deterministic, not guaranteed
  globally optimal.
- For a product spread over several cart lines (variants), the units with the highest
  individual price are consumed first.
- The bundle price is split over the consumed units proportionally to their individual prices
  (integer floor per unit; the remainder goes to the most expensive unit) so the sum is exact.
  Cart lines are split into several priced lines when only some units are in a bundle or units
  get different prices; bundle lines carry `bundleId` and no `appliedDiscount`.
- Invariant: `subtotal - discountTotal === itemsTotal` (property-tested).

## Other modules

- `shipping.ts`: fee by zone (defaults Kakanj 0, rest of BiH 10 KM, no free threshold).
- `order-status.ts`: order state machine, side effects per transition, return status.
- `exchange.ts`: exchange/return state machine, admin decision, eligibility
  (deadline = `deliveredAt` + 14 × 24 h, exclusive), refund amount.
- `stock.ts`: low stock badge, available sizes.
