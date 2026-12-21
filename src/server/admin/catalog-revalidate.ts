import "server-only";

import { updateTag } from "next/cache";

import { CACHE_TAGS, productTag } from "@/server/cache-tags";

/**
 * Which cached shop data each kind of admin change touches. `updateTag`
 * expires it immediately, so the next shop request already shows the change.
 * Only callable from server actions.
 */
export const revalidateCatalog = {
  /** Listings, search, homepage cards and bundles all read rows tagged `products`. */
  product(productId: string) {
    updateTag(CACHE_TAGS.products);
    updateTag(productTag(productId));
  },
  /** A deleted product also disappears from discounts and bundles. */
  productDeleted(productId: string) {
    this.product(productId);
    updateTag(CACHE_TAGS.pricing);
  },
  /** Names, sizes and colours shown on product cards, pages and filters. */
  attributes() {
    updateTag(CACHE_TAGS.products);
  },
  /** Navigation, discount scopes (ancestors), product pages and homepage sections by slug. */
  categories() {
    updateTag(CACHE_TAGS.categories);
    updateTag(CACHE_TAGS.pricing);
    updateTag(CACHE_TAGS.products);
    updateTag(CACHE_TAGS.homepage);
  },
  discounts() {
    updateTag(CACHE_TAGS.pricing);
  },
  bundles() {
    updateTag(CACHE_TAGS.pricing);
  },
  homepage() {
    updateTag(CACHE_TAGS.homepage);
  },
};
