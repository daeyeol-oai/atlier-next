import {
  createCartQuoteFromProducts,
  sanitizeCartItems,
} from "@/lib/store/cart";
import {
  getProductById,
  getProductBySlug,
  getProducts,
} from "@/lib/store/catalog";
import { storePath } from "@/lib/store/locale";
import type { CartItem, LocalizedProduct } from "@/lib/store/types";

import {
  assistantToolFailure,
  assistantToolSuccess,
  type AssistantClientEnvironment,
  type AssistantClientState,
  type AssistantToolMode,
  type AssistantToolResult,
} from "./contracts";
import type { AssistantToolName } from "./registry";
import {
  clearCartInputSchema,
  compareProductsInputSchema,
  getCartInputSchema,
  getProductInputSchema,
  getWishlistInputSchema,
  navigateStoreInputSchema,
  searchProductsInputSchema,
  setCartItemInputSchema,
  setLocaleInputSchema,
  setWishlistItemInputSchema,
  startCheckoutInputSchema,
} from "./schemas";

const clientToolNames = new Set<AssistantToolName>([
  "search_products",
  "get_product",
  "compare_products",
  "navigate_store",
  "set_store_locale",
  "get_cart",
  "set_cart_item",
  "clear_cart",
  "get_wishlist",
  "set_wishlist_item",
  "start_checkout",
]);

export function isClientAssistantToolName(
  name: AssistantToolName,
): boolean {
  return clientToolNames.has(name);
}

async function catalogProducts(
  environment: AssistantClientEnvironment,
  locale: "en" | "ko" | "zh",
) {
  return environment.getCatalogProducts
    ? environment.getCatalogProducts(locale)
    : getProducts(locale);
}

async function findProduct(
  environment: AssistantClientEnvironment,
  reference: string,
  locale: "en" | "ko" | "zh",
) {
  const products = await catalogProducts(environment, locale);
  return (
    products.find((product) => product.id === reference) ??
    products.find((product) => product.slug === reference) ??
    getProductById(reference, locale) ??
    getProductBySlug(reference, locale)
  );
}

async function cartQuote(
  environment: AssistantClientEnvironment,
  items: CartItem[],
  locale: "en" | "ko" | "zh",
) {
  return createCartQuoteFromProducts(
    items,
    await catalogProducts(environment, locale),
  );
}

function productSummary(product: LocalizedProduct) {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    subtitle: product.subtitle,
    description: product.description,
    category: product.category,
    materials: product.material,
    priceCents: product.priceCents,
    currency: "USD" as const,
    dimensions: product.dimensions,
    leadTime: product.leadTime,
    stock: product.stock,
    image: product.image,
    imageAlt: product.imageAlt,
  };
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

export async function executeClientAssistantTool(input: {
  name: AssistantToolName;
  arguments: unknown;
  callId: string;
  mode: AssistantToolMode;
  environment: AssistantClientEnvironment;
}): Promise<AssistantToolResult> {
  const { name, callId, mode, environment } = input;

  if (!isClientAssistantToolName(name)) {
    return assistantToolFailure({
      toolName: name,
      callId,
      mode,
      code: "CLIENT_TOOL_UNSUPPORTED",
      message: `${name} is not a client-executed assistant tool.`,
    });
  }

  switch (name) {
    case "search_products": {
      const args = searchProductsInputSchema.parse(input.arguments);
      const query = args.query?.normalize("NFKC").toLocaleLowerCase() ?? null;
      let products = (await catalogProducts(environment, args.locale))
        .filter(
          (product) =>
            args.category === "all" || product.category === args.category,
        )
        .filter(
          (product) =>
            !query ||
            [
              product.name,
              product.subtitle,
              product.description,
              product.categoryLabel,
              product.material.join(" "),
              product.sku,
            ]
              .join(" ")
              .normalize("NFKC")
              .toLocaleLowerCase()
              .includes(query),
        )
        .filter(
          (product) =>
            args.minPriceCents === null ||
            product.priceCents >= args.minPriceCents,
        )
        .filter(
          (product) =>
            args.maxPriceCents === null ||
            product.priceCents <= args.maxPriceCents,
        )
        .filter((product) => {
          if (!args.materials.length) return true;
          const materialText = product.material.join(" ").toLocaleLowerCase();
          return args.materials.some((material) =>
            materialText.includes(material.toLocaleLowerCase()),
          );
        });

      if (args.sort === "price_asc") {
        products = [...products].sort((a, b) => a.priceCents - b.priceCents);
      } else if (args.sort === "price_desc") {
        products = [...products].sort((a, b) => b.priceCents - a.priceCents);
      } else if (args.sort === "name") {
        products = [...products].sort((a, b) =>
          a.name.localeCompare(b.name, args.locale),
        );
      } else {
        products = [...products].sort(
          (a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)),
        );
      }

      const matches = products.slice(0, args.limit).map(productSummary);
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: matches.length
          ? `Found ${matches.length} matching piece${matches.length === 1 ? "" : "s"}.`
          : "No catalog pieces matched those filters.",
        data: {
          products: matches,
          returned: matches.length,
          totalMatched: products.length,
        },
      });
    }

    case "get_product": {
      const args = getProductInputSchema.parse(input.arguments);
      const product = await findProduct(environment, args.product, args.locale);
      if (!product) {
        return assistantToolFailure({
          toolName: name,
          callId,
          mode,
          code: "PRODUCT_NOT_FOUND",
          message: "That product is not in the current ATLIER catalog.",
        });
      }

      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: `Retrieved ${product.name}.`,
        data: { product: productSummary(product), story: product.story },
      });
    }

    case "compare_products": {
      const args = compareProductsInputSchema.parse(input.arguments);
      const references = unique(args.products);
      const products = (
        await Promise.all(
          references.map((reference) =>
            findProduct(environment, reference, args.locale),
          ),
        )
      ).filter((product): product is LocalizedProduct => Boolean(product));

      if (products.length < 2) {
        return assistantToolFailure({
          toolName: name,
          callId,
          mode,
          code: "COMPARISON_NEEDS_PRODUCTS",
          message: "At least two valid, distinct catalog products are required.",
        });
      }

      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: `Compared ${products.length} catalog pieces.`,
        data: {
          products: products.map(productSummary),
          lowestPriceProductId: [...products].sort(
            (a, b) => a.priceCents - b.priceCents,
          )[0]?.id,
          shortestLeadTimeProductId: null,
        },
      });
    }

    case "navigate_store": {
      const args = navigateStoreInputSchema.parse(input.arguments);
      const pathByDestination = {
        home: "",
        shop: "/shop",
        cart: "/cart",
        wishlist: "/wishlist",
        checkout: "/checkout",
        account: "/account",
        orders: "/account",
        sign_in: "/auth/sign-in",
        sign_up: "/auth/sign-up",
      } as const;

      let path: string;
      if (args.destination === "product") {
        if (!args.productSlug) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "PRODUCT_SLUG_REQUIRED",
            message: "A product slug is required to open a product page.",
          });
        }
        if (!await findProduct(environment, args.productSlug, args.locale)) {
          return assistantToolFailure({
            toolName: name,
            callId,
            mode,
            code: "PRODUCT_NOT_FOUND",
            message: "That product page is not in the current ATLIER catalog.",
          });
        }
        path = storePath(args.locale, `/product/${args.productSlug}`);
      } else {
        path = storePath(args.locale, pathByDestination[args.destination]);
      }

      await environment.navigate(path);
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: `Opened ${args.destination.replaceAll("_", " ")}.`,
        data: { destination: args.destination, path },
      });
    }

    case "set_store_locale": {
      const args = setLocaleInputSchema.parse(input.arguments);
      await environment.setLocale(args.locale);
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: `Storefront language changed to ${args.locale}.`,
        data: { locale: args.locale },
      });
    }

    case "get_cart": {
      const args = getCartInputSchema.parse(input.arguments);
      const quote = await cartQuote(
        environment,
        environment.getState().cartItems,
        args.locale,
      );
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: quote.lines.length
          ? `The cart contains ${quote.lines.length} line item${quote.lines.length === 1 ? "" : "s"}.`
          : "The cart is empty.",
        data: { quote },
      });
    }

    case "set_cart_item": {
      const args = setCartItemInputSchema.parse(input.arguments);
      const product = await findProduct(environment, args.productId, args.locale);
      if (!product) {
        return assistantToolFailure({
          toolName: name,
          callId,
          mode,
          code: "PRODUCT_NOT_FOUND",
          message: "That product is not in the current ATLIER catalog.",
        });
      }

      const currentItems = sanitizeCartItems(environment.getState().cartItems);
      const currentQuantity =
        currentItems.find((item) => item.productId === args.productId)?.quantity ??
        0;
      const requestedQuantity =
        args.operation === "increment"
          ? currentQuantity + args.quantity
          : args.quantity;
      const quantity = Math.min(requestedQuantity, product.stock, 10);
      const nextItems = sanitizeCartItems([
        ...currentItems.filter((item) => item.productId !== args.productId),
        { productId: args.productId, quantity },
      ]);

      await environment.replaceCartItems(nextItems);
      const quote = await cartQuote(environment, nextItems, args.locale);
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message:
          quantity > 0
            ? `${product.name} is now quantity ${quantity} in the cart.`
            : `${product.name} was removed from the cart.`,
        data: {
          productId: product.id,
          quantity,
          stockLimited: requestedQuantity > quantity,
          quote,
        },
      });
    }

    case "clear_cart": {
      const args = clearCartInputSchema.parse(input.arguments);
      if (!args.confirm) {
        return assistantToolFailure({
          toolName: name,
          callId,
          mode,
          code: "CONFIRMATION_REQUIRED",
          message: "The cart was not cleared because explicit confirmation is required.",
        });
      }
      await environment.replaceCartItems([]);
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: "The cart is now empty.",
        data: {
          quote: createCartQuoteFromProducts([], []),
        },
      });
    }

    case "get_wishlist": {
      const args = getWishlistInputSchema.parse(input.arguments);
      const productIds = unique(environment.getState().wishlistProductIds);
      const availableProducts = await catalogProducts(environment, args.locale);
      const productIndex = new Map(
        availableProducts.map((product) => [product.id, product]),
      );
      const products = productIds.flatMap((productId) => {
        const product = productIndex.get(productId);
        return product ? [productSummary(product)] : [];
      });
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: products.length
          ? `${products.length} saved piece${products.length === 1 ? "" : "s"}.`
          : "The wishlist is empty.",
        data: { products },
      });
    }

    case "set_wishlist_item": {
      const args = setWishlistItemInputSchema.parse(input.arguments);
      const product = await findProduct(environment, args.productId, args.locale);
      if (!product) {
        return assistantToolFailure({
          toolName: name,
          callId,
          mode,
          code: "PRODUCT_NOT_FOUND",
          message: "That product is not in the current ATLIER catalog.",
        });
      }

      const current = unique(environment.getState().wishlistProductIds);
      const next = args.saved
        ? unique([...current, product.id])
        : current.filter((productId) => productId !== product.id);
      await environment.replaceWishlistProductIds(next);
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: args.saved
          ? `${product.name} was saved.`
          : `${product.name} was removed from saved pieces.`,
        data: { productId: product.id, saved: args.saved, productIds: next },
      });
    }

    case "start_checkout": {
      const args = startCheckoutInputSchema.parse(input.arguments);
      const quote = await cartQuote(
        environment,
        environment.getState().cartItems,
        args.locale,
      );
      if (!quote.lines.length) {
        return assistantToolFailure({
          toolName: name,
          callId,
          mode,
          code: "EMPTY_CART",
          message: "Add at least one available product before checkout.",
        });
      }

      await environment.onCheckoutRequested?.();
      const path = storePath(args.locale, "/checkout");
      await environment.navigate(path);
      return assistantToolSuccess({
        toolName: name,
        callId,
        mode,
        message: "Checkout is ready. No payment has been placed yet.",
        data: { path, quote },
      });
    }
  }

  return assistantToolFailure({
    toolName: name,
    callId,
    mode,
    code: "CLIENT_TOOL_UNSUPPORTED",
    message: `${name} is not implemented by the client tool adapter.`,
  });
}

export function createInMemoryAssistantClientEnvironment(
  initial?: Partial<AssistantClientState>,
  options?: Pick<AssistantClientEnvironment, "getCatalogProducts">,
): AssistantClientEnvironment & { snapshot: () => AssistantClientState } {
  let state: AssistantClientState = {
    locale: initial?.locale ?? "en",
    cartItems: sanitizeCartItems(initial?.cartItems ?? []),
    wishlistProductIds: unique(initial?.wishlistProductIds ?? []),
    currentPath: initial?.currentPath ?? "/en",
  };

  return {
    getCatalogProducts: options?.getCatalogProducts,
    getState: () => ({
      ...state,
      cartItems: [...state.cartItems],
      wishlistProductIds: [...state.wishlistProductIds],
    }),
    replaceCartItems: (cartItems) => {
      state = { ...state, cartItems: sanitizeCartItems(cartItems) };
    },
    replaceWishlistProductIds: (wishlistProductIds) => {
      state = { ...state, wishlistProductIds: unique(wishlistProductIds) };
    },
    setLocale: (locale) => {
      state = { ...state, locale };
    },
    navigate: (currentPath) => {
      state = { ...state, currentPath };
    },
    snapshot: () => ({
      ...state,
      cartItems: [...state.cartItems],
      wishlistProductIds: [...state.wishlistProductIds],
    }),
  };
}

export function mergeCartState(
  current: CartItem[],
  updates: CartItem[],
): CartItem[] {
  return sanitizeCartItems([...current, ...updates]);
}
