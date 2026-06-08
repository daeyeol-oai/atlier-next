import type { Metadata } from "next";
import { AuthForm } from "@/components/store/auth-form";
import { safeInternalRedirect } from "@/lib/auth/redirect";
import { normalizeStoreLocale } from "@/lib/store/locale";
import { getStorePageMetadata } from "@/lib/store/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  return getStorePageMetadata(
    normalizeStoreLocale((await params).locale),
    "signIn",
  );
}

export default async function SignInPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  const redirectTo = safeInternalRedirect((await searchParams).next);
  return <AuthForm locale={locale} mode="sign-in" redirectTo={redirectTo} />;
}
