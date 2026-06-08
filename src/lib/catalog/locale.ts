import { defaultLocale, locales, type Locale } from "./types";

export const localeNames: Record<Locale, string> = {
  en: "English",
  ko: "한국어",
  zh: "简体中文",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && locales.includes(value as Locale);
}

export const isStoreLocale = isLocale;

export function normalizeLocale(value?: string | null): Locale {
  if (!value) return defaultLocale;

  const normalized = value.trim().toLowerCase().replaceAll("_", "-");
  if (isLocale(normalized)) return normalized;
  if (normalized.startsWith("ko-")) return "ko";
  if (normalized.startsWith("zh-")) return "zh";
  if (normalized.startsWith("en-")) return "en";
  return defaultLocale;
}

export const normalizeStoreLocale = normalizeLocale;

export function storePath(locale: string | null | undefined, path = ""): string {
  const normalizedLocale = normalizeLocale(locale);
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `/${normalizedLocale}${normalizedPath === "/" ? "" : normalizedPath}`;
}
