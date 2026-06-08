import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { StoreShell } from "@/components/store/store-shell";
import "@/components/store/storefront.css";
import { messageCatalog } from "@/lib/catalog/messages";
import { isStoreLocale } from "@/lib/store/locale";
import { STORE_LOCALES } from "@/lib/store/types";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isStoreLocale(locale)) return {};
  const copy = messageCatalog[locale].metadata;

  return {
    title: {
      default: copy.homeTitle,
      template: "%s — ATLIER",
    },
    description: copy.siteDescription,
    alternates: {
      languages: {
        en: "/en",
        ko: "/ko",
        "zh-CN": "/zh",
      },
    },
  };
}

export function generateStaticParams() {
  return STORE_LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isStoreLocale(locale)) notFound();

  return <StoreShell locale={locale}>{children}</StoreShell>;
}
