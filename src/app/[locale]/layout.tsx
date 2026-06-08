import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { StoreShell } from "@/components/store/store-shell";
import "@/components/store/storefront.css";
import { isStoreLocale } from "@/lib/store/locale";
import { STORE_LOCALES, type StoreLocale } from "@/lib/store/types";

const localeMetadata: Record<
  StoreLocale,
  { title: string; description: string }
> = {
  en: {
    title: "Furniture for considered rooms",
    description:
      "A quiet collection of enduring furniture, honest materials and useful objects.",
  },
  ko: {
    title: "사려 깊은 공간을 위한 가구",
    description:
      "오래 쓰는 가구와 정직한 소재, 일상에 꼭 필요한 오브제를 소개합니다.",
  },
  zh: {
    title: "为从容空间而作的家具",
    description: "甄选经久耐用的家具、诚实材质与真正有用的日常物件。",
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!isStoreLocale(locale)) return {};
  const copy = localeMetadata[locale];

  return {
    title: {
      default: copy.title,
      template: "%s — ATLIER",
    },
    description: copy.description,
    alternates: {
      languages: {
        en: "/en",
        ko: "/ko",
        zh: "/zh",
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
