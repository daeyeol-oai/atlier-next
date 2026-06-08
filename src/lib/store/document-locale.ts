import { isStoreLocale } from "./locale";
import type { StoreLocale } from "./types";

export const DOCUMENT_LOCALE_HEADER = "x-atlier-document-locale";

const documentLanguageTags: Record<StoreLocale, string> = {
  en: "en",
  ko: "ko",
  zh: "zh-CN",
};

export function getDocumentLocaleFromPathname(pathname: string): StoreLocale {
  const firstSegment = pathname.split("/").filter(Boolean)[0];
  return isStoreLocale(firstSegment) ? firstSegment : "en";
}

export function getDocumentLanguageTag(locale?: string | null): string {
  return documentLanguageTags[isStoreLocale(locale) ? locale : "en"];
}
