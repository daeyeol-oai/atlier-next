import type { Metadata } from "next";
import { AuthForm } from "@/components/store/auth-form";
import { normalizeStoreLocale } from "@/lib/store/locale";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = normalizeStoreLocale((await params).locale);
  return <AuthForm locale={locale} mode="sign-up" />;
}
