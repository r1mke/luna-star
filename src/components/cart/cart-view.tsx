"use client";

import { Button, ButtonLink, Skeleton, StarIcon } from "@/components/ui";

import { CartItemRow } from "./cart-item";
import { useCart } from "./cart-store";
import { CartTotals } from "./cart-totals";
import { useHydrated, usePricedCart } from "./use-priced-cart";

export function CartEmpty() {
  return (
    <div className="flex flex-col items-center py-16 text-center" data-testid="cart-empty">
      <StarIcon size={28} className="text-gold" />
      <h2 className="mt-4 font-serif text-3xl font-semibold">Vaša korpa je prazna</h2>
      <p className="mt-3 max-w-md text-muted">
        Pogledajte našu ponudu i dodajte artikle koji vam se sviđaju.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Nastavi kupovinu</ButtonLink>
        <ButtonLink href="/dostava-i-placanje" variant="outline">
          Dostava i plaćanje
        </ButtonLink>
      </div>
    </div>
  );
}

/** Skeleton matching the cart layout (lines left, totals right). */
export function CartSkeleton() {
  return (
    <div
      className="grid gap-10 lg:grid-cols-[1fr_380px]"
      aria-busy="true"
      aria-label="Učitavanje korpe"
    >
      <ul>
        {[0, 1].map((i) => (
          <li key={i} className="flex gap-4 border-b border-line py-5">
            <Skeleton className="h-30 w-24" />
            <div className="flex flex-1 flex-col gap-3">
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-11 w-32" />
            </div>
          </li>
        ))}
      </ul>
      <div className="space-y-3 bg-cream p-6">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    </div>
  );
}

/** /korpa: the browser's cart, always priced by the server. */
export function CartView() {
  const hydrated = useHydrated();
  const lines = useCart();
  const { data, pending, error, retry } = usePricedCart(lines);

  if (!hydrated) return <CartSkeleton />;
  if (lines.length === 0) return <CartEmpty />;
  if (!data) {
    if (error) {
      return (
        <div className="py-16 text-center" role="alert">
          <p>Cijene trenutno nije moguće učitati.</p>
          <Button className="mt-4" onClick={retry}>
            Pokušaj ponovo
          </Button>
        </div>
      );
    }
    return <CartSkeleton />;
  }

  const issues = data.items.filter((i) => i.status !== "ok").length;
  const checkoutBlocked = !data.canCheckout || pending;

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1fr_380px]">
      <section aria-labelledby="cart-lines-title">
        <h2 id="cart-lines-title" className="sr-only">
          Artikli u korpi
        </h2>
        {issues > 0 && (
          <p className="mb-2 bg-cream px-4 py-3 text-sm" role="status">
            Neki artikli nisu dostupni u traženoj količini. Ispravite ih da biste nastavili.
          </p>
        )}
        <ul aria-busy={pending}>
          {data.items.map((item) => (
            <CartItemRow key={item.variantId} item={item} busy={false} />
          ))}
        </ul>
      </section>

      <aside className="bg-cream p-6 lg:sticky lg:top-6" aria-labelledby="cart-summary-title">
        <h2 id="cart-summary-title" className="mb-4 font-serif text-2xl font-semibold">
          Pregled
        </h2>
        <div className={pending ? "opacity-60 transition-opacity" : undefined} aria-busy={pending}>
          <CartTotals cart={data} />
        </div>
        {error && (
          <p className="mt-3 text-sm text-sale" role="alert">
            Cijene nisu osvježene.{" "}
            <button type="button" className="underline" onClick={retry}>
              Pokušaj ponovo
            </button>
          </p>
        )}
        <ButtonLink
          href="/narudzba"
          size="lg"
          className="mt-6 w-full"
          aria-disabled={checkoutBlocked || undefined}
          tabIndex={checkoutBlocked ? -1 : undefined}
        >
          Nastavi na narudžbu
        </ButtonLink>
        <ul className="mt-5 space-y-1 text-xs text-muted">
          <li>Plaćanje pouzećem, gotovinom kuriru</li>
          <li>Dostava 1–3 radna dana</li>
          <li>Zamjena u roku od 14 dana</li>
        </ul>
      </aside>
    </div>
  );
}
