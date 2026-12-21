import Image from "next/image";
import Link from "next/link";

import { WishlistButton } from "@/components/account/wishlist-button";
import { Price, Skeleton, cn } from "@/components/ui";
import type { ProductCardData } from "@/server/catalog/listing";

/** 2 columns on phones, 3 on tablets, 4 on desktop (with or without a filter sidebar). */
export const CARD_SIZES = "(min-width: 1280px) 300px, (min-width: 768px) 33vw, 50vw";

function Badges({ product }: { product: ProductCardData }) {
  const { percentOff } = product.price;
  const badges: { label: string; className: string }[] = [];
  if (product.stock === "OUT_OF_STOCK")
    badges.push({ label: "Rasprodano", className: "bg-muted text-white" });
  if (percentOff) badges.push({ label: `−${percentOff}%`, className: "bg-sale text-white" });
  if (product.isNew) badges.push({ label: "Novo", className: "bg-navy text-white" });
  if (product.stock === "LAST_PIECES")
    badges.push({ label: "Posljednji komadi", className: "bg-white text-navy" });
  if (badges.length === 0) return null;
  return (
    <ul className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
      {badges.map((b) => (
        <li
          key={b.label}
          className={cn(
            "px-2 py-1 text-[11px] leading-none font-bold tracking-[0.08em] uppercase",
            b.className,
          )}
        >
          {b.label}
        </li>
      ))}
    </ul>
  );
}

export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductCardData;
  /** Eager-load images in the first row (above the fold). */
  priority?: boolean;
}) {
  const soldOut = product.stock === "OUT_OF_STOCK";
  return (
    <article className="group relative flex flex-col gap-2">
      <div className="relative aspect-[4/5] overflow-hidden bg-cream">
        {product.image && (
          <Image
            src={product.image.url}
            alt={product.image.alt}
            fill
            sizes={CARD_SIZES}
            loading={priority ? "eager" : "lazy"}
            className={cn("object-cover", soldOut && "opacity-60")}
          />
        )}
        {product.hoverImage && (
          <Image
            src={product.hoverImage.url}
            alt=""
            fill
            sizes={CARD_SIZES}
            loading="lazy"
            className="object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100 motion-reduce:transition-none"
          />
        )}
        <Badges product={product} />
      </div>
      <WishlistButton
        productId={product.id}
        productName={product.name}
        className="absolute top-2 right-2 z-10"
      />
      <h3 className="text-[15px] leading-snug font-medium">
        <Link
          href={`/proizvod/${product.slug}`}
          className="after:absolute after:inset-0 hover:underline hover:underline-offset-4"
        >
          {product.name}
        </Link>
      </h3>
      <Price amount={product.price.finalPrice} oldAmount={product.price.price} />
      <div className="flex items-center justify-between gap-2">
        {product.colors.length > 0 && (
          <ul className="flex items-center gap-1.5" aria-label="Boje">
            {product.colors.map((c) => (
              <li
                key={c.name}
                title={c.name}
                className="size-3.5 rounded-full border-2 border-white outline outline-[#D9D3C9]"
                style={{ backgroundColor: c.hex }}
              >
                <span className="sr-only">{c.name}</span>
              </li>
            ))}
            {product.moreColors > 0 && (
              <li className="text-xs text-muted">
                +{product.moreColors}
                <span className="sr-only"> boja</span>
              </li>
            )}
          </ul>
        )}
        {product.sizeRange && (
          <p className="text-xs tracking-wide text-muted">
            <span className="sr-only">Veličine: </span>
            {product.sizeRange}
          </p>
        )}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="aspect-[4/5] w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-3.5 w-1/2" />
    </div>
  );
}
