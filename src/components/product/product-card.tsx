import Image from "next/image";
import Link from "next/link";

import { WishlistButton } from "@/components/account/wishlist-button";
import { Price } from "@/components/ui";

import { productHref } from "./links";

export type ProductCardProps = {
  id: string;
  slug: string;
  name: string;
  imageUrl: string | null;
  imageAlt?: string;
  /** Regular price (feninga). */
  price: number;
  /** Price after the best discount (feninga). */
  finalPrice: number;
  /** On the wishlist page: the heart starts filled and removing refreshes the list. */
  onWishlistPage?: boolean;
};

/**
 * Minimal product card (image, name, price) for the related-products strip
 * and search results. TODO(F2 merge): unify with Shop-A's listing card.
 */
export function ProductCard({
  id,
  slug,
  name,
  imageUrl,
  imageAlt,
  price,
  finalPrice,
  onWishlistPage,
}: ProductCardProps) {
  return (
    <div className="relative">
      <Link href={productHref(slug)} className="group flex flex-col gap-2.5">
        <div className="relative aspect-[4/5] overflow-hidden bg-[#EEE]">
          {imageUrl && (
            <Image
              src={imageUrl}
              alt={imageAlt ?? name}
              fill
              sizes="(min-width: 1024px) 25vw, 50vw"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          )}
          {finalPrice < price && (
            <span className="absolute top-2 left-2 bg-sale px-2 py-1 text-[11px] font-bold tracking-wider text-white uppercase">
              Akcija
            </span>
          )}
        </div>
        <span className="text-[15px] font-medium group-hover:underline">{name}</span>
        <Price amount={finalPrice} oldAmount={price} />
      </Link>
      <WishlistButton
        productId={id}
        productName={name}
        initialWished={onWishlistPage}
        refreshOnChange={onWishlistPage}
        className="absolute top-2 right-2"
      />
    </div>
  );
}
