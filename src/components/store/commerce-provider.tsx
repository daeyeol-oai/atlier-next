"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type {
  CartItem,
  CommerceOrderSummary,
  MockOrder,
  StoreLocale,
} from "@/lib/store/types";
import {
  GUEST_WISHLIST_STORAGE_KEY,
  sanitizeGuestWishlist,
} from "@/lib/store/client-storage";

type CommerceContextValue = {
  items: CartItem[];
  wishlist: string[];
  orders: CommerceOrderSummary[];
  hydrated: boolean;
  cartCount: number;
  addItem: (productId: string, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  completeOrder: (order: MockOrder) => void;
};

const CommerceContext = createContext<CommerceContextValue | null>(null);

function loadJson<T>(key: string, fallback: T): T {
  try {
    const value = window.localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

type ServerCartResponse = {
  cart?: { items?: Array<{ productId: string; quantity: number }> };
};

type ServerWishlistResponse = {
  products?: Array<{ id: string }>;
  persistence?: "client" | "sqlite";
};

export function CommerceProvider({
  children,
  locale,
}: {
  children: ReactNode;
  locale: StoreLocale;
}) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [orders, setOrders] = useState<CommerceOrderSummary[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const itemsRef = useRef<CartItem[]>([]);
  const wishlistRef = useRef<string[]>([]);
  const wishlistPersistenceRef = useRef<"client" | "sqlite">("client");
  const cartPersistenceRef = useRef<Promise<void>>(Promise.resolve());
  const cartPersistenceGenerationRef = useRef(0);

  const commitItems = useCallback((next: CartItem[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const commitWishlist = useCallback((next: string[]) => {
    wishlistRef.current = next;
    setWishlist(next);
  }, []);

  const persistCartItem = useCallback(
    (productId: string, quantity: number) => {
      const generation = cartPersistenceGenerationRef.current;
      const task = cartPersistenceRef.current
        .then(async () => {
          if (generation !== cartPersistenceGenerationRef.current) return;
          const response = await fetch("/api/cart", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ productId, quantity, locale }),
            keepalive: true,
          });
          if (!response.ok) throw new Error("Unable to persist cart.");
        })
        .catch(() => {
          // Optimistic state remains usable while the persistence layer recovers.
        });
      cartPersistenceRef.current = task;
      return task;
    },
    [locale],
  );

  const hydrateCommerce = useCallback(
    async ({ clearLocal = false }: { clearLocal?: boolean } = {}) => {
      setHydrated(false);
      if (clearLocal) {
        window.localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
        commitItems([]);
        commitWishlist([]);
        setOrders([]);
      }

      const localWishlist = clearLocal
        ? []
        : sanitizeGuestWishlist(
            loadJson<unknown>(GUEST_WISHLIST_STORAGE_KEY, []),
          );

      try {
        const cartResponse = await fetch(`/api/cart?locale=${locale}`, {
          cache: "no-store",
        });
        if (!cartResponse.ok) throw new Error("Unable to load cart.");
        const cartData = (await cartResponse.json()) as ServerCartResponse;
        commitItems(
          (cartData.cart?.items ?? []).map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        );
      } catch {
        commitItems([]);
      }

      try {
        const wishlistResponse = await fetch(`/api/wishlist?locale=${locale}`, {
          cache: "no-store",
        });
        if (!wishlistResponse.ok) throw new Error("Unable to load wishlist.");
        let wishlistData = (await wishlistResponse.json()) as ServerWishlistResponse;
        if (wishlistData.persistence === "sqlite" && localWishlist.length) {
          const mergeResponse = await fetch("/api/wishlist/merge", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ productIds: localWishlist, locale }),
          });
          if (!mergeResponse.ok) throw new Error("Unable to merge guest wishlist.");
          wishlistData = (await mergeResponse.json()) as ServerWishlistResponse;
          window.localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
        }
        const serverWishlist = (wishlistData.products ?? []).map((product) => product.id);
        wishlistPersistenceRef.current = wishlistData.persistence ?? "client";
        commitWishlist(
          wishlistData.persistence === "sqlite" ? serverWishlist : localWishlist,
        );
      } catch {
        wishlistPersistenceRef.current = "client";
        commitWishlist(localWishlist);
      }

      setHydrated(true);
    },
    [commitItems, commitWishlist, locale],
  );

  useEffect(() => {
    const hydrationTask = window.setTimeout(() => {
      void hydrateCommerce();
    }, 0);
    return () => window.clearTimeout(hydrationTask);
  }, [hydrateCommerce]);

  useEffect(() => {
    const handleAuthChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ status?: string }>).detail;
      cartPersistenceGenerationRef.current += 1;
      void hydrateCommerce({
        clearLocal: detail?.status === "signed-out",
      });
    };
    window.addEventListener("atelier:auth-changed", handleAuthChanged);
    return () => window.removeEventListener("atelier:auth-changed", handleAuthChanged);
  }, [hydrateCommerce]);

  useEffect(() => {
    if (hydrated && wishlistPersistenceRef.current === "client") {
      window.localStorage.setItem(
        GUEST_WISHLIST_STORAGE_KEY,
        JSON.stringify(wishlist),
      );
    }
  }, [hydrated, wishlist]);

  const addItem = useCallback((productId: string, quantity = 1) => {
    const current = itemsRef.current;
    const existing = current.find((item) => item.productId === productId);
    const next = existing
      ? current.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(10, item.quantity + quantity) }
          : item,
        )
      : [...current, { productId, quantity: Math.max(1, quantity) }];
    const persisted = next.find((item) => item.productId === productId);
    commitItems(next);
    void persistCartItem(productId, persisted?.quantity ?? 1);
  }, [commitItems, persistCartItem]);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    const current = itemsRef.current;
    const next =
      quantity < 1
        ? current.filter((item) => item.productId !== productId)
        : current.map((item) =>
            item.productId === productId
              ? { ...item, quantity: Math.min(10, Math.floor(quantity)) }
              : item,
          );
    commitItems(next);
    void persistCartItem(productId, quantity);
  }, [commitItems, persistCartItem]);

  const removeItem = useCallback((productId: string) => {
    commitItems(itemsRef.current.filter((item) => item.productId !== productId));
    void persistCartItem(productId, 0);
  }, [commitItems, persistCartItem]);

  const clearCart = useCallback(() => {
    const current = itemsRef.current;
    commitItems([]);
    void Promise.all(current.map((item) => persistCartItem(item.productId, 0)));
  }, [commitItems, persistCartItem]);

  const toggleWishlist = useCallback((productId: string) => {
    const current = wishlistRef.current;
    const next = current.includes(productId)
        ? current.filter((id) => id !== productId)
        : [...current, productId];
    commitWishlist(next);
    void fetch("/api/wishlist", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId }),
      keepalive: true,
    }).catch(() => undefined);
  }, [commitWishlist]);

  const completeOrder = useCallback((order: MockOrder) => {
    const summary: CommerceOrderSummary = {
      id: order.id,
      createdAt: order.createdAt,
      totalCents: order.quote.totalCents,
    };
    setOrders((current) => [summary, ...current].slice(0, 20));
    commitItems([]);
  }, [commitItems]);

  const value = useMemo<CommerceContextValue>(
    () => ({
      items,
      wishlist,
      orders,
      hydrated,
      cartCount: items.reduce((total, item) => total + item.quantity, 0),
      addItem,
      setQuantity,
      removeItem,
      clearCart,
      toggleWishlist,
      completeOrder,
    }),
    [
      items,
      wishlist,
      orders,
      hydrated,
      addItem,
      setQuantity,
      removeItem,
      clearCart,
      toggleWishlist,
      completeOrder,
    ],
  );

  return <CommerceContext.Provider value={value}>{children}</CommerceContext.Provider>;
}

export function useCommerce() {
  const context = useContext(CommerceContext);
  if (!context) throw new Error("useCommerce must be used inside CommerceProvider");
  return context;
}
