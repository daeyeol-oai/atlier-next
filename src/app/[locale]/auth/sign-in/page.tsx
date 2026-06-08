import type { Metadata } from "next";
import { AuthForm } from "@/components/store/auth-form";
import { safeInternalRedirect } from "@/lib/auth/redirect";
import { normalizeStoreLocale } from "@/lib/store/locale";

export const metadata: Metadata = { title: "Sign in" };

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
