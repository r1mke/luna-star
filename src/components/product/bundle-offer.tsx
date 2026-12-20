"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";

import { cart } from "@/components/cart/cart-store";
import type { BundleOfferView } from "@/server/catalog/product-view";
import { formatKM } from "@/shared/format";

import { productHref } from "./links";

/**
 * "Kompletiraj izgled". The package price shown is computed by the server with
 * the domain (`priceCart` for one set); the cart re-prices on every view, so
 * the set price applies automatically once all its products are in the cart.
 *
 * "Dodaj komplet u korpu" adds the selected variant of this product plus the
 * other products that need no choice (one variant in stock). Products that need
 * a size are linked instead, with a note — the customer completes the set there.
 */
export function BundleOffer({
  offer,
  currentVariantId,
  onNeedSize,
  onAdded,
}: {
  offer: BundleOfferView;
  currentVariantId: string | null;
  onNeedSize: () => void;
  onAdded: () => void;
}) {
  const others = offer.items.filter((i) => !i.isCurrent);
  const needChoice = others.filter((i) => i.autoVariantId === null);
  const current = offer.items.find((i) => i.isCurrent);

  const addSet = () => {
    if (!currentVariantId) {
      onNeedSize();
      return;
    }
    cart.add(currentVariantId, current?.quantity ?? 1);
    for (const item of others) {
      if (item.autoVariantId) cart.add(item.autoVariantId, item.quantity);
    }
    onAdded();
  };

  return (
    <section
      aria-labelledby={`bundle-${offer.id}`}
      className="flex flex-col gap-3 bg-cream px-5 py-[18px]"
    >
      <h2 id={`bundle-${offer.id}`} className="text-[13px] font-bold tracking-widest uppercase">
        Kompletiraj izgled
      </h2>
      <div className="flex items-center gap-3">
        {offer.items.map((item, i) => (
          <Fragment key={item.productId}>
            {i > 0 && (
              <span className="text-xl text-muted" aria-hidden="true">
                +
              </span>
            )}
            <div className="relative h-[70px] w-14 flex-none overflow-hidden bg-[#EEE]">
              {item.imageUrl && (
                <Image src={item.imageUrl} alt="" fill sizes="56px" className="object-cover" />
              )}
            </div>
          </Fragment>
        ))}
        <p className="min-w-0 flex-1 text-sm leading-snug">
          {offer.items.map((item, i) => (
            <Fragment key={item.productId}>
              {i > 0 && " + "}
              {item.isCurrent ? (
                item.name
              ) : (
                <Link href={productHref(item.slug)} className="underline underline-offset-2">
                  {item.name}
                </Link>
              )}
            </Fragment>
          ))}
          <br />
          <b>Cijena kompleta: {formatKM(offer.price)}</b> <span className="sr-only">umjesto</span>
          <s className="text-muted">{formatKM(offer.regularTotal)}</s>
        </p>
      </div>
      {needChoice.length === 0 ? (
        <button
          type="button"
          onClick={addSet}
          className="min-h-11 self-start border-b border-navy text-[13px] font-semibold"
        >
          Dodaj komplet u korpu
        </button>
      ) : (
        <p className="text-[13px] text-muted">
          Dodajte u korpu ovaj artikal i{" "}
          {needChoice.map((item, i) => (
            <Fragment key={item.productId}>
              {i > 0 && ", "}
              <Link
                href={productHref(item.slug)}
                className="font-semibold text-navy underline underline-offset-2"
              >
                {item.name}
              </Link>
            </Fragment>
          ))}
          : cijena kompleta se u korpi obračunava automatski.
        </p>
      )}
    </section>
  );
}
