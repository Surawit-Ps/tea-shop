"use client";

import { useSyncExternalStore } from "react";
import type { Customer, Product } from "./types";

/**
 * Tiny external stores (optionally persisted to localStorage) read with useSyncExternalStore.
 * The server snapshot is always the initial value, so SSR/prerender output never depends on
 * the browser and hydration stays consistent; the stored value appears right after hydration.
 */
function createStore<T>(initial: T, persistKey?: string) {
  let state = initial;
  let loaded = !persistKey;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = localStorage.getItem(persistKey!);
      if (raw) state = JSON.parse(raw) as T;
    } catch {
      /* ignore corrupt storage */
    }
  };

  const set = (next: T | ((prev: T) => T)) => {
    load();
    state = typeof next === "function" ? (next as (p: T) => T)(state) : next;
    if (persistKey) localStorage.setItem(persistKey, JSON.stringify(state));
    listeners.forEach((l) => l());
  };

  const get = () => {
    load();
    return state;
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => {
      if (e.key === persistKey && e.newValue !== null) {
        state = JSON.parse(e.newValue) as T;
        listeners.forEach((fn) => fn());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  };

  const use = () => useSyncExternalStore(subscribe, get, () => initial);
  return { get, set, use };
}

// ---- customer session ----
export type Session = { token: string; customer: Customer } | null;
export const sessionStore = createStore<Session>(null, "baitoey.session");
export const useSession = sessionStore.use;
export const logout = () => sessionStore.set(null);

// ---- back-office key ----
export const adminKeyStore = createStore<string | null>(null, "baitoey.adminKey");
export const useAdminKey = adminKeyStore.use;

// ---- cart ----
export type CartLine = { product: Product; qty: number };
export const cartStore = createStore<CartLine[]>([], "baitoey.cart");
export const useCart = cartStore.use;

export const cart = {
  add(product: Product, qty = 1) {
    cartStore.set((lines) => {
      const found = lines.find((l) => l.product.id === product.id);
      if (found) {
        return lines.map((l) =>
          l.product.id === product.id ? { ...l, qty: Math.min(l.qty + qty, product.stock) } : l,
        );
      }
      return [...lines, { product, qty: Math.min(qty, product.stock) }];
    });
  },
  setQty(id: number, qty: number) {
    cartStore.set((lines) =>
      qty <= 0
        ? lines.filter((l) => l.product.id !== id)
        : lines.map((l) => (l.product.id === id ? { ...l, qty: Math.min(qty, l.product.stock) } : l)),
    );
  },
  remove(id: number) {
    cartStore.set((lines) => lines.filter((l) => l.product.id !== id));
  },
  clear() {
    cartStore.set([]);
  },
};

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);
export const cartTotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty * l.product.price, 0);

// ---- transient UI state ----
export const uiStore = createStore({ cartOpen: false, chatOpen: false });
export const useUI = uiStore.use;
export const ui = {
  openCart: () => uiStore.set((s) => ({ ...s, cartOpen: true })),
  closeCart: () => uiStore.set((s) => ({ ...s, cartOpen: false })),
  toggleChat: (open?: boolean) => uiStore.set((s) => ({ ...s, chatOpen: open ?? !s.chatOpen })),
};
