"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { localeNames, storePath } from "@/lib/store/locale";
import { storeCopy } from "@/lib/store/copy";
import { STORE_LOCALES, type StoreLocale } from "@/lib/store/types";
import { useCommerce } from "./commerce-provider";

export function SiteHeader({ locale }: { locale: StoreLocale }) {
  const copy = storeCopy[locale];
  const pathname = usePathname();
  const router = useRouter();
  const { cartCount, wishlist } = useCommerce();
  const [menuOpen, setMenuOpen] = useState(false);

  const localizedPath = (nextLocale: StoreLocale) => {
    const parts = pathname.split("/");
    parts[1] = nextLocale;
    return parts.join("/") || `/${nextLocale}`;
  };

  const handleLocaleNavigation = (
    event: MouseEvent<HTMLAnchorElement>,
    nextLocale: StoreLocale,
  ) => {
    setMenuOpen(false);
    if (!window.location.search) return;
    event.preventDefault();
    router.push(`${localizedPath(nextLocale)}${window.location.search}`);
  };

  const navigation = [
    [copy.navNew, storePath(locale, "/shop")],
    [copy.navFurniture, storePath(locale, "/shop?category=seating")],
    [copy.navLighting, storePath(locale, "/shop?category=lighting")],
    [copy.navMaterials, storePath(locale, "/shop")],
    [copy.navJournal, storePath(locale, "/journal")],
  ];

  return (
    <header className="qm-header">
      <Link className="qm-wordmark" href={storePath(locale)} aria-label={copy.homeLabel}>
        ATLIER
      </Link>

      <nav className="qm-primary-nav" aria-label={copy.primaryNavigation}>
        {navigation.map(([label, href]) => (
          <Link href={href} key={`${label}-${href}`} onClick={() => setMenuOpen(false)}>
            {label}
          </Link>
        ))}
      </nav>

      <div className="qm-utility-nav">
        <nav className="qm-language-switcher" aria-label={copy.languageNavigation}>
          {STORE_LOCALES.map((item) => (
            <Link
              aria-current={item === locale ? "page" : undefined}
              className={item === locale ? "is-active" : undefined}
              href={localizedPath(item)}
              key={item}
              onClick={(event) => handleLocaleNavigation(event, item)}
            >
              {localeNames[item]}
            </Link>
          ))}
        </nav>
        <Link href={storePath(locale, "/shop")} onClick={() => setMenuOpen(false)}>
          {copy.search}
        </Link>
        <Link href={storePath(locale, "/account")} onClick={() => setMenuOpen(false)}>
          {copy.account}
        </Link>
        <Link href={storePath(locale, "/wishlist")} onClick={() => setMenuOpen(false)}>
          {copy.wishlist} ({wishlist.length})
        </Link>
        <Link href={storePath(locale, "/cart")} onClick={() => setMenuOpen(false)}>
          {copy.cart} ({cartCount})
        </Link>
      </div>

      <button
        aria-expanded={menuOpen}
        aria-controls="mobile-store-menu"
        className="qm-menu-toggle"
        onClick={() => setMenuOpen((open) => !open)}
        type="button"
      >
        {menuOpen ? copy.close : copy.menu}
      </button>

      {menuOpen ? (
        <div className="qm-mobile-menu" id="mobile-store-menu">
          <nav aria-label={copy.mobileNavigation}>
            {navigation.map(([label, href]) => (
              <Link href={href} key={`${label}-${href}`} onClick={() => setMenuOpen(false)}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="qm-mobile-utilities">
            <Link href={storePath(locale, "/wishlist")} onClick={() => setMenuOpen(false)}>
              {copy.wishlist} ({wishlist.length})
            </Link>
            <Link href={storePath(locale, "/account")} onClick={() => setMenuOpen(false)}>
              {copy.account}
            </Link>
            <Link href={storePath(locale, "/cart")} onClick={() => setMenuOpen(false)}>
              {copy.cart} ({cartCount})
            </Link>
          </div>
          <nav className="qm-mobile-languages" aria-label={copy.languageNavigation}>
            {STORE_LOCALES.map((item) => (
              <Link
                aria-current={item === locale ? "page" : undefined}
                href={localizedPath(item)}
                key={item}
                onClick={(event) => handleLocaleNavigation(event, item)}
              >
                {localeNames[item]}
              </Link>
            ))}
          </nav>
        </div>
      ) : null}
    </header>
  );
}
