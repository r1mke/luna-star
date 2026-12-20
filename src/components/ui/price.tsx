import { formatKM } from "@/shared/format";

import { cn } from "./cn";

/**
 * Displays a price. Amounts are integer feninga (see src/shared/format.ts).
 * When `oldAmount` is higher than `amount`, the old price is struck through
 * and the current price uses the sale colour.
 */
export function Price({
  amount,
  oldAmount,
  className,
}: {
  amount: number;
  oldAmount?: number | null;
  className?: string;
}) {
  const discounted = oldAmount != null && oldAmount > amount;
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}>
      {discounted && <span className="sr-only">Nova cijena:</span>}
      <span className={cn("font-bold whitespace-nowrap", discounted ? "text-sale" : "text-navy")}>
        {formatKM(amount)}
      </span>
      {discounted && (
        <>
          <span className="sr-only">Stara cijena:</span>
          <s className="text-sm whitespace-nowrap text-muted">{formatKM(oldAmount)}</s>
        </>
      )}
    </span>
  );
}
