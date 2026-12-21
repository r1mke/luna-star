"use client";

import { useEffect, useSyncExternalStore } from "react";

/**
 * Wishlist state for the hearts in the shop. Loaded in the browser, once for
 * all hearts on a page, so shop pages stay cached and shared by everyone.
 * Reloaded when hearts (re)appear, because signing in or out is a soft
 * navigation that keeps this module alive.
 */
const FRESH_MS = 2000;
const EMPTY: ReadonlySet<string> = new Set();

let ids: ReadonlySet<string> | null = null;
let loadedAt = 0;
let loading = false;
/** Bumped by local changes, so a slower response cannot overwrite them. */
let version = 0;
const listeners = new Set<() => void>();

function set(next: ReadonlySet<string>) {
  ids = next;
  listeners.forEach((l) => l());
}

async function load(): Promise<void> {
  if (loading || Date.now() - loadedAt < FRESH_MS) return;
  loading = true;
  const startedAt = version;
  try {
    const response = await fetch("/api/lista-zelja", { cache: "no-store" });
    if (!response.ok) return;
    const body = (await response.json()) as { ids: string[] };
    if (version === startedAt) set(new Set(body.ids));
    loadedAt = Date.now();
  } catch {
    // Offline: hearts keep their last known state.
  } finally {
    loading = false;
  }
}

export const wishlistStore = {
  mark(productId: string, wished: boolean) {
    version += 1;
    const next = new Set(ids ?? EMPTY);
    if (wished) next.add(productId);
    else next.delete(productId);
    set(next);
  },
  /** Load again when hearts are shown next time (e.g. after signing in). */
  expire() {
    loadedAt = 0;
  },
};

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Whether a product is saved; `initial` is used until the state is loaded. */
export function useWished(productId: string, initial = false): boolean {
  useEffect(() => void load(), []);
  return useSyncExternalStore(
    subscribe,
    () => ids?.has(productId) ?? initial,
    () => initial,
  );
}
