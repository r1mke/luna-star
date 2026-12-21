import type { Metadata } from "next";

import { EmptyState, PageTitle } from "@/components/account/parts";
import { ProductCard } from "@/components/product/product-card";
import { ButtonLink } from "@/components/ui";
import { getWishlist } from "@/server/account/wishlist";
import { requireUser } from "@/server/auth/guards";

export const metadata: Metadata = { title: "Lista želja" };

export default async function WishlistPage() {
  const user = await requireUser({ returnTo: "/moj-nalog/lista-zelja" });
  const products = await getWishlist(user.id, new Date());
  return (
    <>
      <PageTitle>Lista želja</PageTitle>
      {products.length === 0 ? (
        <EmptyState action={<ButtonLink href="/novo">Pogledaj novo u ponudi</ButtonLink>}>
          Lista želja je prazna. Dodajte artikle klikom na srce.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:gap-6" data-testid="wishlist">
          {products.map((p) => (
            <li key={p.id}>
              <ProductCard {...p} onWishlistPage />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
