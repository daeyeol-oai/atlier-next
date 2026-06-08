import type { Metadata } from "next";
import { AuthForm } from "@/components/store/auth-form";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return getStorePageMetadata(
    normalizeStoreLocale((await params).locale),
    "signUp",
  );
}

export default async function SignUpPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  return <AuthForm locale={locale} mode="sign-up" />;
}
