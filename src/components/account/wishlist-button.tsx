"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { setWishlistAction } from "@/app/(shop)/moj-nalog/lista-zelja/actions";
import { cn } from "@/components/ui";

import { useWished, wishlistStore } from "./wishlist-store";

/** Heart toggle. Anonymous customers are sent to login and back. */
export function WishlistButton({
  productId,
  productName,
  initialWished,
  refreshOnChange,
  className,
}: {
  productId: string;
  productName: string;
  initialWished?: boolean;
  /** Re-render the page after a change (the wishlist page itself). */
  refreshOnChange?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const wished = useWished(productId, initialWished);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    if (pending) return;
    const next = !wished;
    setPending(true);
    setError(null);
    wishlistStore.mark(productId, next);
    try {
      const result = await setWishlistAction({ productId, wished: next });
      if (result.status === "OK") {
        if (refreshOnChange) router.refresh();
        return;
      }
      wishlistStore.mark(productId, !next);
      if (result.status === "LOGIN_REQUIRED") {
        wishlistStore.expire();
        const here = `${window.location.pathname}${window.location.search}`;
        router.push(`/prijava?redirect=${encodeURIComponent(here)}`);
      } else {
        setError(result.message);
      }
    } catch {
      wishlistStore.mark(productId, !next);
      setError("Lista želja nije sačuvana. Pokušajte ponovo.");
    } finally {
      setPending(false);
    }
  }

  return (
    <span className={cn("block", className)}>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={wished}
        aria-label={`Lista želja: ${productName}`}
        className="flex size-11 items-center justify-center rounded-full bg-white/90 text-navy hover:bg-white"
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill={wished ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
          aria-hidden="true"
          className={wished ? "text-sale" : undefined}
        >
          <path d="M12 20.5C5.5 16 3 12.6 3 9.1 3 6.4 5.1 4.5 7.5 4.5c1.8 0 3.5 1 4.5 2.8 1-1.8 2.7-2.8 4.5-2.8 2.4 0 4.5 1.9 4.5 4.6 0 3.5-2.5 6.9-9 11.4z" />
        </svg>
      </button>
      {error && (
        <span
          role="alert"
          className="absolute right-0 z-20 mt-1 block w-44 bg-white p-2 text-xs text-sale shadow-lg"
        >
          {error}
        </span>
      )}
    </span>
  );
}
