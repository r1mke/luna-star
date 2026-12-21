import type { Metadata } from "next";

import { OrderList } from "@/components/account/order-row";
import { AccountPagination, EmptyState, PageTitle, pageParam } from "@/components/account/parts";
import { ButtonLink } from "@/components/ui";
import { listOrders } from "@/server/account/orders";
import { requireUser } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Moje narudžbe" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function OrdersPage({ searchParams }: Props) {
  const user = await requireUser({ returnTo: "/moj-nalog/narudzbe" });
  const result = await listOrders(user.id, pageParam((await searchParams).stranica));
  return (
    <>
      <PageTitle>Moje narudžbe</PageTitle>
      {result.total > 0 ? (
        <OrderList orders={result.items} />
      ) : (
        <EmptyState action={<ButtonLink href="/novo">Pogledaj novo u ponudi</ButtonLink>}>
          Još nemate narudžbi.
        </EmptyState>
      )}
      <AccountPagination
        basePath="/moj-nalog/narudzbe"
        page={result.page}
        pageCount={result.pageCount}
      />
    </>
  );
}
