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
  addItem: (productId: string, quantity?: number) => Promise<CartMutationResult>;
  setQuantity: (productId: string, quantity: number) => Promise<CartMutationResult>;
  removeItem: (productId: string) => Promise<CartMutationResult>;
  clearCart: () => Promise<CartMutationResult>;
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

export type CartMutationResult = {
  persisted: boolean;
  authoritative: boolean;
  items: CartItem[];
};

type ServerWishlistResponse = {
  products?: Array<{ id: string }>;
  persistence?: "client" | "sqlite";
};

type CartFetcher = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

export function cartItemsFromServerPayload(payload: unknown): CartItem[] {
  if (!payload || typeof payload !== "object" || !("cart" in payload)) {
    throw new Error("Cart response is missing its cart payload.");
  }
  const cart = (payload as { cart?: unknown }).cart;
  if (!cart || typeof cart !== "object" || !("items" in cart)) {
    throw new Error("Cart response is missing its items.");
  }
  const rawItems = (cart as { items?: unknown }).items;
  if (!Array.isArray(rawItems)) {
    throw new Error("Cart response items are invalid.");
  }

  const seen = new Set<string>();
  return rawItems.map((item) => {
    if (!item || typeof item !== "object") {
      throw new Error("Cart response contains an invalid item.");
    }
    const { productId, quantity } = item as {
      productId?: unknown;
      quantity?: unknown;
    };
    if (
      typeof productId !== "string" ||
      !productId.trim() ||
      seen.has(productId) ||
      !Number.isInteger(quantity) ||
      Number(quantity) < 1 ||
      Number(quantity) > 10
    ) {
      throw new Error("Cart response contains an invalid item.");
    }
    seen.add(productId);
    return { productId, quantity: Number(quantity) };
  });
}

export async function requestCartMutation({
  productId,
  quantity,
  locale,
  fallbackItems,
  fetcher = fetch,
}: {
  productId: string;
  quantity: number;
  locale: StoreLocale;
  fallbackItems: CartItem[];
  fetcher?: CartFetcher;
}): Promise<CartMutationResult> {
  try {
    const response = await fetcher("/api/cart", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ productId, quantity, locale }),
      keepalive: true,
    });
    if (!response.ok) throw new Error("Unable to persist cart.");
    return {
      persisted: true,
      authoritative: true,
      items: cartItemsFromServerPayload(await response.json()),
    };
  } catch {
    try {
      const response = await fetcher(`/api/cart?locale=${locale}`, {
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Unable to recover cart.");
      return {
        persisted: false,
        authoritative: true,
        items: cartItemsFromServerPayload(await response.json()),
      };
    } catch {
      return {
        persisted: false,
        authoritative: false,
        items: fallbackItems,
      };
    }
  }
}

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
  const authoritativeItemsRef = useRef<CartItem[]>([]);
  const wishlistRef = useRef<string[]>([]);
  const wishlistPersistenceRef = useRef<"client" | "sqlite">("client");
  const cartPersistenceRef = useRef<Promise<void>>(Promise.resolve());
  const cartPersistenceGenerationRef = useRef(0);
  const cartMutationRevisionRef = useRef(0);

  const commitItems = useCallback((next: CartItem[]) => {
    itemsRef.current = next;
    setItems(next);
  }, []);

  const commitAuthoritativeItems = useCallback(
    (next: CartItem[]) => {
      authoritativeItemsRef.current = next;
      commitItems(next);
    },
    [commitItems],
  );

  const commitWishlist = useCallback((next: string[]) => {
    wishlistRef.current = next;
    setWishlist(next);
  }, []);

  const persistCartItem = useCallback(
    (productId: string, quantity: number) => {
      const generation = cartPersistenceGenerationRef.current;
      const revision = ++cartMutationRevisionRef.current;
      const task = cartPersistenceRef.current.then(async () => {
        if (generation !== cartPersistenceGenerationRef.current) {
          return {
            persisted: false,
            authoritative: false,
            items: authoritativeItemsRef.current,
          } satisfies CartMutationResult;
        }

        const result = await requestCartMutation({
          productId,
          quantity,
          locale,
          fallbackItems: authoritativeItemsRef.current,
        });
        if (generation !== cartPersistenceGenerationRef.current) {
          return {
            persisted: false,
            authoritative: false,
            items: authoritativeItemsRef.current,
          } satisfies CartMutationResult;
        }
        if (result.authoritative) {
          authoritativeItemsRef.current = result.items;
        }
        if (revision === cartMutationRevisionRef.current) {
          commitItems(result.items);
        }
        return result;
      });
      cartPersistenceRef.current = task.then(
        () => undefined,
        () => undefined,
      );
      return task;
    },
    [commitItems, locale],
  );

  const hydrateCommerce = useCallback(
    async ({ clearLocal = false }: { clearLocal?: boolean } = {}) => {
      setHydrated(false);
      if (clearLocal) {
        window.localStorage.removeItem(GUEST_WISHLIST_STORAGE_KEY);
        commitAuthoritativeItems([]);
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
        commitAuthoritativeItems(
          cartItemsFromServerPayload(await cartResponse.json()),
        );
      } catch {
        commitAuthoritativeItems([]);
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
    [commitAuthoritativeItems, commitWishlist, locale],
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
      cartMutationRevisionRef.current += 1;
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
    const normalizedQuantity = Number.isFinite(quantity)
      ? Math.min(10, Math.max(1, Math.floor(quantity)))
      : 1;
    const next = existing
      ? current.map((item) =>
        item.productId === productId
          ? { ...item, quantity: Math.min(10, item.quantity + normalizedQuantity) }
          : item,
        )
      : [...current, { productId, quantity: normalizedQuantity }];
    const persisted = next.find((item) => item.productId === productId);
    commitItems(next);
    return persistCartItem(productId, persisted?.quantity ?? 1);
  }, [commitItems, persistCartItem]);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    if (!Number.isFinite(quantity)) {
      return Promise.resolve({
        persisted: false,
        authoritative: false,
        items: authoritativeItemsRef.current,
      } satisfies CartMutationResult);
    }
    const normalizedQuantity = Math.min(10, Math.floor(quantity));
    const current = itemsRef.current;
    const next =
      normalizedQuantity < 1
        ? current.filter((item) => item.productId !== productId)
        : current.map((item) =>
            item.productId === productId
              ? { ...item, quantity: normalizedQuantity }
              : item,
          );
    commitItems(next);
    return persistCartItem(productId, normalizedQuantity);
  }, [commitItems, persistCartItem]);

  const removeItem = useCallback((productId: string) => {
    commitItems(itemsRef.current.filter((item) => item.productId !== productId));
    return persistCartItem(productId, 0);
  }, [commitItems, persistCartItem]);

  const clearCart = useCallback(() => {
    const current = itemsRef.current;
    commitItems([]);
    if (!current.length) {
      return Promise.resolve({
        persisted: true,
        authoritative: true,
        items: [],
      } satisfies CartMutationResult);
    }
    return Promise.all(
      current.map((item) => persistCartItem(item.productId, 0)),
    ).then((results) => ({
      persisted: results.every((result) => result.persisted),
      authoritative: results.at(-1)?.authoritative ?? false,
      items: results.at(-1)?.items ?? authoritativeItemsRef.current,
    }));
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
    cartPersistenceGenerationRef.current += 1;
    cartMutationRevisionRef.current += 1;
    commitAuthoritativeItems([]);
  }, [commitAuthoritativeItems]);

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
