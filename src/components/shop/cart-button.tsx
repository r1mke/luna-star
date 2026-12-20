"use client";

import Link from "next/link";

import { useCartCount } from "@/components/cart/cart-store";

import { BagIcon } from "./icons";
import { articlesWord } from "./plural";

/** Header cart link with a live piece count from the local cart. */
export function CartButton() {
  const count = useCartCount();
  const label = count > 0 ? `Korpa, ${count} ${articlesWord(count)}` : "Korpa";
  return (
    <Link
      href="/korpa"
      aria-label={label}
      className="relative flex size-11 items-center justify-center text-navy hover:text-navy-hover"
    >
      <BagIcon />
      {count > 0 && (
        <span
          data-testid="cart-count"
          aria-hidden="true"
          className="absolute top-1 right-0.5 min-w-[18px] rounded-full bg-navy px-1 text-center text-[10px] leading-[18px] font-bold text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
