import { cn } from "@/components/ui";
import type { PricedCartDTO } from "@/server/orders/cart-pricing";
import { formatKM } from "@/shared/format";

/** "0,00 KM (Kakanj) / 10,00 KM (ostatak BiH)" while no city is chosen. */
export function shippingRangeText(shipping: PricedCartDTO["shipping"]): string {
  const kakanj = shipping.kakanjFee === 0 ? "besplatno" : formatKM(shipping.kakanjFee);
  return `Kakanj ${kakanj} · ostatak BiH ${formatKM(shipping.bihFee)}`;
}

/** Subtotal, discount, shipping and total. Amounts come from the server. */
export function CartTotals({ cart, className }: { cart: PricedCartDTO; className?: string }) {
  const { shipping } = cart;
  return (
    <dl className={cn("space-y-2 text-sm", className)} data-testid="cart-totals">
      <div className="flex justify-between gap-4">
        <dt className="text-muted">Međuzbir</dt>
        <dd className="font-semibold whitespace-nowrap">{formatKM(cart.subtotal)}</dd>
      </div>
      {cart.discountTotal > 0 && (
        <div className="flex justify-between gap-4 text-sale">
          <dt>Popust</dt>
          <dd className="font-semibold whitespace-nowrap">−{formatKM(cart.discountTotal)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-4">
        <dt className="text-muted">Dostava</dt>
        <dd className="text-right font-semibold" data-testid="shipping-fee">
          {shipping.fee === null ? (
            <span className="font-normal text-muted">{shippingRangeText(shipping)}</span>
          ) : shipping.fee === 0 ? (
            "Besplatna"
          ) : (
            <span className="whitespace-nowrap">{formatKM(shipping.fee)}</span>
          )}
        </dd>
      </div>
      {shipping.freeShippingThreshold !== null && shipping.fee !== 0 && (
        <div className="text-xs text-muted">
          <dt className="sr-only">Besplatna dostava</dt>
          <dd>Besplatna dostava za narudžbe od {formatKM(shipping.freeShippingThreshold)}.</dd>
        </div>
      )}
      <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
        <dt className="font-bold">
          Ukupno
          {shipping.fee === null && (
            <span className="block text-xs font-normal text-muted">bez dostave</span>
          )}
        </dt>
        <dd className="text-xl font-bold whitespace-nowrap" data-testid="cart-total">
          {formatKM(cart.total)}
        </dd>
      </div>
    </dl>
  );
}
