"use client";

import { useSyncExternalStore } from "react";

import { LIMITS } from "@/shared/limits";

/**
 * Client-side cart: ONLY variant ids and quantities, persisted in
 * localStorage. Prices are never stored here — the server prices the cart on
 * every view (CLAUDE.md rule 1). Shared by the product page ("Dodaj u korpu"),
 * the header badge and the cart/checkout pages.
 */
export type CartLine = { variantId: string; quantity: number };

const STORAGE_KEY = "mavistar.cart.v1";
const MAX_LINES = 50;
const EMPTY: CartLine[] = [];

let lines: CartLine[] | null = null;
const listeners = new Set<() => void>();

function sanitize(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const merged = new Map<string, number>();
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const { variantId, quantity } = item as Record<string, unknown>;
    if (typeof variantId !== "string" || variantId.length === 0 || variantId.length > 64) continue;
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1) continue;
    merged.set(variantId, Math.min((merged.get(variantId) ?? 0) + quantity, LIMITS.QUANTITY_MAX));
  }
  return [...merged].slice(0, MAX_LINES).map(([variantId, quantity]) => ({ variantId, quantity }));
}

function read(): CartLine[] {
  if (lines) return lines;
  try {
    lines = sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]"));
  } catch {
    lines = [];
  }
  return lines;
}

function write(next: CartLine[]): void {
  lines = sanitize(next);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    // Storage full or disabled (private mode): keep the in-memory cart.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      lines = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export const cart = {
  get: read,
  add(variantId: string, quantity = 1) {
    write([...read(), { variantId, quantity }]);
  },
  setQuantity(variantId: string, quantity: number) {
    write(
      quantity < 1
        ? read().filter((l) => l.variantId !== variantId)
        : read().map((l) => (l.variantId === variantId ? { ...l, quantity } : l)),
    );
  },
  remove(variantId: string) {
    write(read().filter((l) => l.variantId !== variantId));
  },
  clear() {
    write([]);
  },
};

/** Reactive cart lines (empty during SSR). */
export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Total number of pieces, for the header badge. */
export function useCartCount(): number {
  return useCart().reduce((sum, l) => sum + l.quantity, 0);
}

export const __testing = { sanitize };
