import type { ReactNode } from "react";
import { ShoppingAssistantContainer } from "@/components/assistant";
import type { StoreLocale } from "@/lib/store/types";
import { CommerceCommandBridge } from "./commerce-command-bridge";
import { CommerceProvider } from "./commerce-provider";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function StoreShell({
  locale,
  children,
}: {
  locale: StoreLocale;
  children: ReactNode;
}) {
  return (
    <CommerceProvider locale={locale}>
      <div className="qm-site" lang={locale === "zh" ? "zh-CN" : locale}>
        <CommerceCommandBridge locale={locale} />
        <SiteHeader locale={locale} />
        {children}
        <SiteFooter locale={locale} />
        <ShoppingAssistantContainer locale={locale} />
      </div>
    </CommerceProvider>
  );
}
