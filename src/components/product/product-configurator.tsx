"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { WishlistButton } from "@/components/account/wishlist-button";
import { cart } from "@/components/cart/cart-store";
import { cn } from "@/components/ui";
import {
  carrySize,
  clampQuantity,
  isOneSize,
  maxQuantity,
  resolveColor,
  sizeOptions,
} from "@/domain/product-selection";
import type { ProductView } from "@/server/catalog/product-view";
import { formatKM } from "@/shared/format";
import { LIMITS } from "@/shared/limits";

import { BundleOffer } from "./bundle-offer";
import { INFO_LINKS } from "./links";
import { ProductGallery } from "./product-gallery";
import { SizeGuideDialog } from "./size-guide-dialog";

const TOAST_MS = 6000;

/**
 * Interactive part of the product page: gallery, color, size, quantity and
 * "Dodaj u korpu". The color lives in `?boja=` (shareable, server-rendered on
 * first load); switching it updates the URL with history.replaceState, without
 * a server round trip. The cart only receives the variant id and quantity.
 */
export function ProductConfigurator({
  product,
  initialColorSlug,
  infoBox,
  children,
}: {
  product: ProductView;
  initialColorSlug: string | null;
  /** Delivery / payment / exchange summary (server-rendered). */
  infoBox: ReactNode;
  /** Accordions (server-rendered). */
  children: ReactNode;
}) {
  const initialColor = resolveColor(product.colors, initialColorSlug);
  const [colorId, setColorId] = useState(initialColor?.id ?? "");
  const color = product.colors.find((c) => c.id === colorId) ?? product.colors[0];

  const options = color ? sizeOptions(product.variants, color.id, product.lowStockThreshold) : [];
  const oneSize = isOneSize(options);
  const [sizeLabel, setSizeLabel] = useState<string | null>(() => carrySize(options, null));
  const selected = options.find((o) => o.label === sizeLabel && o.stock > 0) ?? null;
  const variant = selected ? product.variants.find((v) => v.id === selected.variantId) : undefined;

  const max = maxQuantity(selected?.stock ?? 0, LIMITS.QUANTITY_MAX);
  const [quantity, setQuantity] = useState(1);
  const qty = clampQuantity(quantity, max) || 1;

  const [showSizeHint, setShowSizeHint] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const sizeGroup = useRef<HTMLDivElement>(null);
  const ids = useId();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  const pickColor = (id: string) => {
    const next = product.colors.find((c) => c.id === id);
    if (!next || next.id === colorId) return;
    setColorId(next.id);
    setSizeLabel(
      carrySize(sizeOptions(product.variants, next.id, product.lowStockThreshold), sizeLabel),
    );
    const url = new URL(window.location.href);
    url.searchParams.set("boja", next.slug);
    window.history.replaceState(null, "", url);
  };

  const pickSize = (label: string) => {
    setSizeLabel(label);
    setShowSizeHint(false);
  };

  const needSize = () => {
    setShowSizeHint(true);
    sizeGroup.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  };

  const allSoldOut = options.every((o) => o.stock <= 0);

  const addToCart = () => {
    if (allSoldOut) return;
    if (!variant) {
      needSize();
      return;
    }
    cart.add(variant.id, qty);
    setToast(qty > 1 ? `Dodano u korpu (${qty} kom)` : "Dodano u korpu");
  };

  const price = variant ?? product;
  const discounted = price.finalPrice < price.price;

  let stockMessage: { text: string; className: string };
  if (allSoldOut)
    stockMessage = { text: "Ova boja je trenutno rasprodana.", className: "text-sale" };
  else if (!selected) stockMessage = { text: "Odaberite veličinu", className: "text-muted" };
  else if (selected.availability === "LOW")
    stockMessage = {
      text:
        selected.stock === 1
          ? "Posljednji komad na stanju!"
          : `Posljednji komadi: na stanju još ${selected.stock} kom.`,
      className: "text-sale",
    };
  else stockMessage = { text: "Na stanju", className: "text-[#2F6B3F]" };

  const ctaLabel = allSoldOut ? "Rasprodano" : variant ? "Dodaj u korpu" : "Odaberite veličinu";

  return (
    <section className="mx-auto flex max-w-7xl flex-wrap items-start gap-8 px-4 pt-4 pb-16 sm:px-6 lg:gap-12">
      <div className="min-w-0 flex-[1_1_520px]">
        {color && (
          <ProductGallery
            key={color.id}
            images={color.images}
            productName={product.name}
            colorName={color.name}
            colorThumbs={product.colors.map((c) => ({
              id: c.id,
              name: c.name,
              imageUrl: c.images[0]?.url ?? null,
            }))}
            selectedColorId={color.id}
            onPickColor={pickColor}
          />
        )}
      </div>

      <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-[22px]">
        <div>
          {discounted && price.discountLabel && (
            <span className="inline-block bg-sale px-2.5 py-1.5 text-[11px] font-bold tracking-[.08em] text-white uppercase">
              {price.percentOff ? `−${price.percentOff}% · ` : ""}
              {price.discountLabel}
            </span>
          )}
          <div className="mt-3.5 mb-1.5 flex items-start justify-between gap-3">
            <h1 className="font-serif text-4xl leading-[1.08] font-medium sm:text-[44px]">
              {product.name}
            </h1>
            <WishlistButton
              productId={product.id}
              productName={product.name}
              className="relative flex-none"
            />
          </div>
          {variant && <div className="text-[13px] text-muted">Šifra: {variant.sku}</div>}
        </div>

        <div
          className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1"
          data-testid="product-price"
        >
          {discounted && <span className="sr-only">Nova cijena:</span>}
          <span className={cn("text-[28px] font-bold", discounted ? "text-sale" : "text-navy")}>
            {formatKM(price.finalPrice)}
          </span>
          {discounted && (
            <>
              <span className="sr-only">Stara cijena:</span>
              <s className="text-[17px] text-muted">{formatKM(price.price)}</s>
              <span className="text-[13px] text-muted">
                Ušteda {formatKM(price.price - price.finalPrice)}
              </span>
            </>
          )}
        </div>

        {product.colors.length > 0 && color && (
          <div>
            <div
              className="mb-2.5 text-[13px] font-bold tracking-widest uppercase"
              id={`${ids}-color`}
            >
              Boja:{" "}
              <span className="font-medium tracking-normal normal-case" data-testid="color-name">
                {color.name}
              </span>
            </div>
            <div className="flex flex-wrap gap-1" role="group" aria-labelledby={`${ids}-color`}>
              {product.colors.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => pickColor(c.id)}
                  aria-label={c.name}
                  aria-pressed={c.id === color.id}
                  className="flex size-11 items-center justify-center rounded-full"
                >
                  <span
                    className={cn(
                      "block size-[34px] rounded-full border-[3px] border-white",
                      c.id === color.id ? "outline-2 outline-navy" : "outline-1 outline-[#D9D3C9]",
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {!oneSize && options.length > 0 && (
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[13px] font-bold tracking-widest uppercase" id={`${ids}-size`}>
                Veličina
              </span>
              {product.sizeGuide && <SizeGuideDialog guide={product.sizeGuide} />}
            </div>
            <div
              ref={sizeGroup}
              role="group"
              aria-labelledby={`${ids}-size`}
              aria-describedby={`${ids}-stock`}
              className="flex flex-wrap gap-2"
            >
              {options.map((o) => {
                const on = selected?.label === o.label;
                const out = o.stock <= 0;
                return (
                  <button
                    key={o.label}
                    type="button"
                    onClick={() => pickSize(o.label)}
                    disabled={out}
                    aria-pressed={on}
                    aria-label={out ? `${o.label}, rasprodano` : o.label}
                    className={cn(
                      "h-12 min-w-14 border px-3 text-sm font-semibold",
                      on ? "border-navy bg-navy text-white" : "border-[#D9D3C9] bg-white text-navy",
                      out && "cursor-not-allowed text-[#7B8190] line-through",
                    )}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="-mt-2 flex flex-col gap-1">
          <p
            id={`${ids}-stock`}
            className={cn("text-[13px] font-semibold", stockMessage.className)}
            data-testid="stock-message"
          >
            {stockMessage.text}
          </p>
          {showSizeHint && !variant && (
            <p role="alert" className="text-sm font-semibold text-sale">
              Molimo odaberite veličinu prije dodavanja u korpu.
            </p>
          )}
        </div>

        {/* Sticky at the bottom on mobile while the buy column is on screen (never covers the footer); inline from lg. */}
        <div
          data-testid="add-to-cart-bar"
          className="sticky bottom-0 z-30 -mx-4 flex gap-3 border-t border-line bg-white px-4 py-3 shadow-[0_-4px_16px_rgba(22,33,58,.08)] sm:-mx-6 sm:px-6 lg:static lg:z-auto lg:mx-0 lg:border-0 lg:p-0 lg:shadow-none"
        >
          <div
            className="flex h-14 flex-none items-center border border-[#D9D3C9]"
            role="group"
            aria-label="Količina"
          >
            <button
              type="button"
              onClick={() => setQuantity(qty - 1)}
              disabled={!variant || qty <= 1}
              aria-label="Smanji količinu"
              className="flex h-full w-11 items-center justify-center text-lg disabled:text-[#B5B9C3]"
            >
              −
            </button>
            <output
              aria-live="polite"
              aria-label="Količina"
              className="w-8 text-center font-semibold"
            >
              {qty}
            </output>
            <button
              type="button"
              onClick={() => setQuantity(qty + 1)}
              disabled={!variant || qty >= max}
              aria-label="Povećaj količinu"
              className="flex h-full w-11 items-center justify-center text-lg disabled:text-[#B5B9C3]"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={addToCart}
            disabled={allSoldOut}
            aria-disabled={!variant ? true : undefined}
            className={cn(
              "h-14 min-w-0 flex-1 bg-navy px-4 text-[15px] font-semibold tracking-[.08em] text-white uppercase transition-colors hover:bg-navy-hover",
              (!variant || allSoldOut) && "bg-navy/70",
            )}
          >
            {ctaLabel}
          </button>
        </div>

        {infoBox}

        {product.bundles.map((offer) => (
          <BundleOffer
            key={offer.id}
            offer={offer}
            currentVariantId={variant?.id ?? null}
            onNeedSize={needSize}
            onAdded={() => setToast("Komplet je dodan u korpu")}
          />
        ))}

        {children}
      </div>

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex justify-center lg:inset-x-auto lg:right-6 lg:bottom-6"
      >
        {toast && (
          <div className="pointer-events-auto flex items-center gap-4 bg-navy px-5 py-3 text-white shadow-lg">
            <span className="font-semibold">✓ {toast}</span>
            <Link
              href={INFO_LINKS.cart}
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              Pogledaj korpu
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
