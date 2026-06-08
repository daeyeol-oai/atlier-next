"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AdminIcon, type AdminIconName } from "./icons";

const primaryNav: Array<{ href: string; label: string; icon: AdminIconName }> = [
  { href: "/admin", label: "Overview", icon: "overview" },
  { href: "/admin/products", label: "Products", icon: "products" },
  { href: "/admin/orders", label: "Orders", icon: "orders" },
  { href: "/admin/customers", label: "Customers", icon: "customers" },
];

const studioNav: Array<{ href: string; label: string; icon: AdminIconName }> = [
  { href: "/admin/improvements", label: "Site improvements", icon: "improvements" },
  { href: "/admin/audit", label: "Audit trail", icon: "audit" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
];

function NavigationLink({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: AdminIconName;
}) {
  const pathname = usePathname();
  const active = href === "/admin" ? pathname === href : pathname.startsWith(href);

  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={`group flex min-h-11 items-center gap-3 border-l px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#777342] ${
        active
          ? "border-[#777342] bg-[#e4e0d6] text-[#1d1e1a]"
          : "border-transparent text-[#68665f] hover:border-[#a7a296] hover:text-[#1d1e1a]"
      }`}
      href={href}
    >
      <AdminIcon className="h-[17px] w-[17px] shrink-0" name={icon} />
      <span>{label}</span>
    </Link>
  );
}

export function AdminShell({ children, userName }: { children: ReactNode; userName: string }) {
  return (
    <div className="min-h-screen bg-[#efede7] text-[#20211d] selection:bg-[#777342] selection:text-white">
      <a
        className="sr-only z-[100] bg-[#20211d] px-4 py-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        href="#admin-content"
      >
        Skip to studio content
      </a>

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[248px] border-r border-[#cbc7be] bg-[#e9e6df] lg:flex lg:flex-col">
        <div className="border-b border-[#cbc7be] px-7 pb-7 pt-8">
          <Link
            className="block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#777342]"
            href="/admin"
          >
            <span className="block font-serif text-[25px] tracking-[0.22em]">ATLIER</span>
            <span className="mt-2 block text-[9px] uppercase tracking-[0.34em] text-[#777342]">
              Studio operations
            </span>
          </Link>
        </div>

        <nav aria-label="Studio navigation" className="flex-1 overflow-y-auto px-3 py-7">
          <p className="mb-3 px-4 text-[9px] font-medium uppercase tracking-[0.26em] text-[#8b887f]">
            Commerce
          </p>
          <div className="space-y-0.5">
            {primaryNav.map((item) => (
              <NavigationLink key={item.href} {...item} />
            ))}
          </div>

          <p className="mb-3 mt-9 px-4 text-[9px] font-medium uppercase tracking-[0.26em] text-[#8b887f]">
            Studio
          </p>
          <div className="space-y-0.5">
            {studioNav.map((item) => (
              <NavigationLink key={item.href} {...item} />
            ))}
          </div>
        </nav>

        <div className="border-t border-[#cbc7be] p-5">
          <Link
            className="flex items-center justify-between border border-[#bcb7ac] px-4 py-3 text-[10px] font-medium uppercase tracking-[0.17em] transition-colors hover:bg-[#dedad0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#777342]"
            href="/"
          >
            <span className="flex items-center gap-2.5">
              <AdminIcon className="h-4 w-4" name="store" />
              View storefront
            </span>
            <AdminIcon className="h-3.5 w-3.5" name="arrow" />
          </Link>
          <div className="mt-5 flex items-center gap-3 px-1">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#262720] font-serif text-xs text-[#f3f0e9]">
              AD
            </span>
            <span>
              <span className="block max-w-[130px] truncate text-[11px] font-medium">{userName}</span>
              <span className="mt-0.5 block text-[9px] uppercase tracking-[0.18em] text-[#817e76]">
                Administrator
              </span>
            </span>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-[#cbc7be] bg-[#efede7]/95 backdrop-blur lg:hidden">
        <div className="flex h-16 items-center justify-between px-5">
          <Link className="font-serif text-xl tracking-[0.2em]" href="/admin">
            ATLIER
          </Link>
          <span className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">Studio</span>
        </div>
        <nav aria-label="Studio navigation" className="flex overflow-x-auto border-t border-[#d5d1c8] px-3">
          {[...primaryNav, ...studioNav].map((item) => (
            <NavigationLink key={item.href} {...item} />
          ))}
        </nav>
      </header>

      <main className="lg:pl-[248px]" id="admin-content">
        <div className="mx-auto min-h-screen w-full max-w-[1560px] px-5 py-8 sm:px-8 lg:px-12 lg:py-11 xl:px-16">
          {children}
        </div>
      </main>
    </div>
  );
}
