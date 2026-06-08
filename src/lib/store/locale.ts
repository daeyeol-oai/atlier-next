export {
  formatPrice,
  isLocale as isStoreLocale,
  normalizeLocale as normalizeStoreLocale,
  storePath,
} from "@/lib/catalog";

import type { StoreLocale } from "@/lib/catalog";

export const localeNames: Record<StoreLocale, string> = {
  en: "EN",
  ko: "한국어",
  zh: "中文",
};
