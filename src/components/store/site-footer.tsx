import Link from "next/link";
import { storeCopy } from "@/lib/store/copy";
import { storePath } from "@/lib/store/locale";
import type { StoreLocale } from "@/lib/store/types";

export function SiteFooter({ locale }: { locale: StoreLocale }) {
  const copy = storeCopy[locale];
  return (
    <footer className="qm-footer">
      <div>
        <Link className="qm-wordmark" href={storePath(locale)}>
          ATLIER
        </Link>
        <p>{copy.footerNote}</p>
      </div>
      <nav aria-label={copy.footerNavigation}>
        <Link href={storePath(locale, "/shop")}>{copy.footerShop}</Link>
        <Link href={storePath(locale, "/account")}>{copy.footerHelp}</Link>
        <Link href={storePath(locale, "/journal")}>{copy.footerAbout}</Link>
      </nav>
      <p className="qm-footer-meta">© {new Date().getFullYear()} ATLIER</p>
    </footer>
  );
}
