import Link from "next/link";

import { articlesWord } from "@/components/shop/plural";
import type { OrderSummary } from "@/server/account/orders";
import { formatKM } from "@/shared/format";
import { formatDate } from "@/shared/format-date";

import { OrderStatusPill } from "./parts";

export function OrderList({ orders }: { orders: OrderSummary[] }) {
  return (
    <ul className="space-y-3" data-testid="order-list">
      {orders.map((o) => (
        <li key={o.number}>
          <Link
            href={`/moj-nalog/narudzbe/${o.number}`}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border border-line p-4 hover:border-navy"
          >
            <span>
              <span className="block font-bold">{o.number}</span>
              <span className="text-sm text-muted">
                {formatDate(o.createdAt)} · {o.pieces} {articlesWord(o.pieces)}
              </span>
            </span>
            <span className="flex items-center gap-4">
              <OrderStatusPill status={o.status} />
              <span className="font-bold whitespace-nowrap">{formatKM(o.total)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
