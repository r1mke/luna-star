"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { priceCartAction } from "@/app/(shop)/korpa/actions";
import type { PricedCartDTO } from "@/server/orders/cart-pricing";

import type { CartLine } from "./cart-store";

const noopSubscribe = () => () => {};

/** False during SSR and hydration, true afterwards (the cart lives in localStorage). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

type State = { key: string; data: PricedCartDTO | null; error: boolean };

/**
 * Asks the server to price the cart whenever the lines or the city change.
 * Responses for outdated inputs are ignored. `pending` is true while the
 * shown data does not match the current input yet.
 */
export function usePricedCart(lines: readonly CartLine[], cityId?: string) {
  const key = JSON.stringify({ lines, cityId: cityId || undefined });
  const [state, setState] = useState<State | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const input = JSON.parse(key) as { lines: CartLine[]; cityId?: string };
    if (input.lines.length === 0) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      priceCartAction(input).then(
        (data) => {
          if (!cancelled) setState({ key, data, error: false });
        },
        () => {
          if (!cancelled) setState((prev) => ({ key, data: prev?.data ?? null, error: true }));
        },
      );
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const empty = lines.length === 0;
  return {
    data: empty ? null : (state?.data ?? null),
    pending: !empty && state?.key !== key,
    error: !empty && state?.key === key && state.error,
    retry,
    /** Replace the shown data (e.g. the fresh cart returned with PRICE_CHANGED). */
    override: (data: PricedCartDTO) => setState({ key, data, error: false }),
  };
}
