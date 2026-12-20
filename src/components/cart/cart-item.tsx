"use client";

import Image from "next/image";
import Link from "next/link";

import { Badge, Button, cn, Price } from "@/components/ui";
import type { CartItemDTO } from "@/server/orders/cart-pricing";
import { formatKM } from "@/shared/format";
import { LIMITS } from "@/shared/limits";

import { cart } from "./cart-store";

/** Warning text for a line that cannot be ordered as is. */
export function itemIssueText(item: CartItemDTO): string | null {
  if (item.status === "unavailable") return "Ovaj artikal više nije dostupan.";
  if (item.status === "insufficient") {
    return item.available === 0
      ? "Rasprodano: ovog artikla više nema na stanju."
      : `Na stanju je samo ${item.available} kom.`;
  }
  return null;
}

export function CartItemThumb({ item, size = "md" }: { item: CartItemDTO; size?: "sm" | "md" }) {
  const image = item.product?.image;
  return (
    <div
      className={cn(
        "relative flex-none overflow-hidden bg-cream",
        size === "md" ? "h-30 w-24" : "h-20 w-16",
      )}
    >
      {image && (
        <Image
          src={image.url}
          alt={image.alt}
          fill
          sizes={size === "md" ? "96px" : "64px"}
          className="object-cover"
        />
      )}
    </div>
  );
}

/** Per-unit prices of a line; several rows when only some units are in a bundle. */
export function ItemPrices({ item }: { item: CartItemDTO }) {
  if (item.portions.length === 0) {
    return item.unitPrice === null ? null : <Price amount={item.unitPrice} />;
  }
  return (
    <ul className="space-y-1">
      {item.portions.map((p, i) => (
        <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {item.portions.length > 1 && <span className="text-muted">{p.quantity} ×</span>}
          <Price amount={p.finalUnitPrice} oldAmount={p.unitPrice} />
          {p.bundleId && (
            <Badge variant="neutral" title={p.bundleName ?? undefined}>
              Komplet
            </Badge>
          )}
          {p.discountLabel && <span className="text-xs text-sale">{p.discountLabel}</span>}
        </li>
      ))}
    </ul>
  );
}

/** One cart line on /korpa: details, quantity stepper, remove, issue + one-click fix. */
export function CartItemRow({ item, busy }: { item: CartItemDTO; busy: boolean }) {
  const issue = itemIssueText(item);
  const name = item.product?.name ?? "Nedostupan artikal";
  const setQty = (q: number) => cart.setQuantity(item.variantId, q);

  return (
    <li
      className="flex gap-4 border-b border-line py-5"
      data-testid="cart-item"
      data-status={item.status}
    >
      <CartItemThumb item={item} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0">
            {item.product ? (
              <Link
                href={`/proizvod/${item.product.slug}`}
                className="font-semibold hover:underline"
              >
                {name}
              </Link>
            ) : (
              <span className="font-semibold text-muted">{name}</span>
            )}
            {item.product && (
              <p className="text-sm text-muted">
                {item.product.colorName} · Veličina {item.product.sizeLabel}
              </p>
            )}
          </div>
          <p
            className="font-bold whitespace-nowrap"
            aria-label={`Ukupno za artikal: ${formatKM(item.lineTotal)}`}
          >
            {item.status === "unavailable" ? "–" : formatKM(item.lineTotal)}
          </p>
        </div>

        <ItemPrices item={item} />

        <div className="flex flex-wrap items-center gap-3">
          {item.status !== "unavailable" && (
            <div
              className="inline-flex items-center border border-line"
              role="group"
              aria-label={`Količina: ${name}`}
            >
              <button
                type="button"
                className="size-11 text-lg disabled:opacity-40"
                onClick={() => setQty(item.quantity - 1)}
                disabled={busy || item.quantity <= 1}
                aria-label="Smanji količinu"
              >
                −
              </button>
              <output
                className="w-8 text-center font-semibold"
                aria-live="polite"
                data-testid="cart-item-qty"
              >
                {item.quantity}
              </output>
              <button
                type="button"
                className="size-11 text-lg disabled:opacity-40"
                onClick={() => setQty(item.quantity + 1)}
                disabled={
                  busy || item.quantity >= LIMITS.QUANTITY_MAX || item.status === "insufficient"
                }
                aria-label="Povećaj količinu"
              >
                +
              </button>
            </div>
          )}
          <Button
            variant="link"
            onClick={() => cart.remove(item.variantId)}
            aria-label={`Ukloni: ${name}`}
          >
            Ukloni
          </Button>
        </div>

        {issue && (
          <div
            className="flex flex-wrap items-center gap-3 border-l-4 border-sale bg-cream px-3 py-2 text-sm"
            role="alert"
          >
            <span className="text-sale">{issue}</span>
            {item.status === "insufficient" && item.available! > 0 ? (
              <Button variant="outline" onClick={() => setQty(item.available!)}>
                Smanji na {item.available}
              </Button>
            ) : (
              <Button variant="outline" onClick={() => cart.remove(item.variantId)}>
                Ukloni
              </Button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
