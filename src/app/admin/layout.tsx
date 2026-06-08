import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/admin-shell";
import { getSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "ATLIER Studio",
  description: "Catalog, commerce, and storefront operations for ATLIER.",
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getSession();
  if (!user) redirect("/en/auth/sign-in?next=/admin");
  if (user.role !== "ADMIN") redirect(`/${user.locale}/account`);
  return <AdminShell userName={user.name}>{children}</AdminShell>;
}
