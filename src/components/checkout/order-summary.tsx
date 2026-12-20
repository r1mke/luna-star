"use client";

import { useState } from "react";

import { CartItemThumb, ItemPrices, itemIssueText } from "@/components/cart/cart-item";
import { CartTotals } from "@/components/cart/cart-totals";
import { cn, Skeleton } from "@/components/ui";
import type { PricedCartDTO } from "@/server/orders/cart-pricing";
import { formatKM } from "@/shared/format";

export function OrderSummarySkeleton() {
  return (
    <div className="space-y-4 bg-cream p-6" aria-hidden="true">
      <Skeleton className="h-7 w-40" />
      {[0, 1].map((i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="h-20 w-16" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
      ))}
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

/**
 * Checkout sidebar: lines and totals priced by the server for the selected
 * city's zone. Sticky on desktop, collapsible on mobile.
 */
export function OrderSummary({ cart, pending }: { cart: PricedCartDTO; pending: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const pieces = cart.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <section className="bg-cream lg:sticky lg:top-6" aria-labelledby="summary-title">
      <button
        type="button"
        className="flex min-h-14 w-full items-center justify-between gap-4 px-5 text-left lg:hidden"
        aria-expanded={expanded}
        aria-controls="summary-body"
        onClick={() => setExpanded((v) => !v)}
      >
        <span className="font-semibold">
          {expanded ? "Sakrij pregled narudžbe" : "Prikaži pregled narudžbe"} ({pieces} kom)
        </span>
        <span className="font-bold whitespace-nowrap">{formatKM(cart.total)}</span>
      </button>
      <div
        id="summary-body"
        className={cn(
          "px-5 pb-6 lg:block lg:p-6",
          expanded ? "block" : "hidden",
          pending && "opacity-60 transition-opacity",
        )}
        aria-busy={pending}
      >
        <h2 id="summary-title" className="mb-4 hidden font-serif text-2xl font-semibold lg:block">
          Vaša narudžba
        </h2>
        <ul className="mb-5 divide-y divide-line border-y border-line">
          {cart.items.map((item) => {
            const issue = itemIssueText(item);
            return (
              <li
                key={item.variantId}
                className="flex gap-3 py-3"
                data-testid="summary-item"
                data-status={item.status}
              >
                <CartItemThumb item={item} size="sm" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold">
                    {item.product?.name ?? "Nedostupan artikal"}{" "}
                    <span className="font-normal text-muted">× {item.quantity}</span>
                  </p>
                  {item.product && (
                    <p className="text-muted">
                      {item.product.colorName} · {item.product.sizeLabel}
                    </p>
                  )}
                  <div className="mt-1">
                    <ItemPrices item={item} />
                  </div>
                  {issue && (
                    <p className="mt-1 font-semibold text-sale" role="alert">
                      {issue}
                    </p>
                  )}
                </div>
                <p className="text-sm font-bold whitespace-nowrap">
                  {item.status === "unavailable" ? "–" : formatKM(item.lineTotal)}
                </p>
              </li>
            );
          })}
        </ul>
        <CartTotals cart={cart} />
        <div className="mt-5 space-y-1 border-t border-line pt-4 text-sm">
          <p>
            <span className="font-semibold">Plaćanje pouzećem</span>: gotovinom kuriru pri
            preuzimanju.
          </p>
          <p className="text-muted">Dostava 1–3 radna dana od potvrde narudžbe.</p>
        </div>
      </div>
    </section>
  );
}
