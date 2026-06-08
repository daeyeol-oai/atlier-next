export const GUEST_WISHLIST_STORAGE_KEY = "atelier.guest-wishlist.v1";

export function sanitizeGuestWishlist(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === "string"))]
    .filter(Boolean)
    .slice(0, 200);
}
