import Link from "next/link";

import { OrderList } from "@/components/account/order-row";
import { EmptyState, PageTitle, SectionTitle } from "@/components/account/parts";
import { ButtonLink } from "@/components/ui";
import { getOverview } from "@/server/account/orders";
import { requireUser } from "@/server/auth/guards";

export default async function AccountPage() {
  const user = await requireUser({ returnTo: "/moj-nalog" });
  const { recentOrders, counts } = await getOverview(user.id);
  const tiles = [
    { href: "/moj-nalog/narudzbe", label: "Narudžbe", value: counts.orders },
    { href: "/moj-nalog/zahtjevi", label: "Otvoreni zahtjevi", value: counts.openRequests },
    { href: "/moj-nalog/adrese", label: "Adrese", value: counts.addresses },
    { href: "/moj-nalog/lista-zelja", label: "Lista želja", value: counts.wishlist },
  ];
  return (
    <>
      <PageTitle intro={user.email}>{user.name ? `Zdravo, ${user.name}` : "Moj nalog"}</PageTitle>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <li key={t.href}>
            <Link
              href={t.href}
              className="flex h-full flex-col justify-between bg-cream p-4 hover:outline hover:outline-navy"
            >
              <span className="text-sm">{t.label}</span>
              <span className="mt-2 font-serif text-3xl font-semibold">{t.value}</span>
            </Link>
          </li>
        ))}
      </ul>
      <section aria-labelledby="recent-orders" className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <SectionTitle id="recent-orders">Posljednje narudžbe</SectionTitle>
          {counts.orders > recentOrders.length && (
            <ButtonLink href="/moj-nalog/narudzbe" variant="link">
              Sve narudžbe
            </ButtonLink>
          )}
        </div>
        {recentOrders.length > 0 ? (
          <OrderList orders={recentOrders} />
        ) : (
          <EmptyState action={<ButtonLink href="/novo">Pogledaj novo u ponudi</ButtonLink>}>
            Još nemate narudžbi.
          </EmptyState>
        )}
      </section>
    </>
  );
}
