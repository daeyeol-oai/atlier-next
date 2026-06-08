import Link from "next/link";
import type { ReactNode } from "react";
import { AdminIcon, type AdminIconName } from "./icons";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="grid gap-7 border-b border-[#bdb9af] pb-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-end lg:pb-10">
      <div>
        <p className="mb-4 flex items-center gap-3 text-[9px] font-medium uppercase tracking-[0.3em] text-[#777342]">
          <span className="block h-px w-8 bg-[#777342]" />
          {eyebrow}
        </p>
        <h1 className="max-w-[17ch] text-balance font-serif text-[clamp(2.65rem,5vw,5.35rem)] font-normal leading-[0.92] tracking-[-0.04em] text-[#20211d]">
          {title}
        </h1>
        {description ? (
          <p className="mt-5 max-w-2xl text-sm leading-6 text-[#65635c] sm:text-[15px]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0 md:pb-1">{action}</div> : null}
    </header>
  );
}

export function PrimaryLink({
  href,
  children,
  icon = "plus",
}: {
  href: string;
  children: ReactNode;
  icon?: AdminIconName;
}) {
  return (
    <Link
      className="inline-flex min-h-12 items-center justify-center gap-3 bg-[#24251f] px-5 py-3 text-[10px] font-semibold uppercase tracking-[0.19em] text-[#f5f1e8] transition-colors hover:bg-[#777342] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#777342]"
      href={href}
    >
      <AdminIcon className="h-4 w-4" name={icon} />
      {children}
    </Link>
  );
}

export function SectionHeading({
  label,
  title,
  action,
}: {
  label?: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#cbc7be] pb-4">
      <div>
        {label ? (
          <p className="mb-2 text-[9px] uppercase tracking-[0.24em] text-[#858178]">{label}</p>
        ) : null}
        <h2 className="font-serif text-[clamp(1.65rem,2.7vw,2.6rem)] font-normal leading-none tracking-[-0.025em]">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

const statusStyles: Record<string, string> = {
  published: "border-[#727147]/35 bg-[#dddec9] text-[#585a2f]",
  paid: "border-[#727147]/35 bg-[#dddec9] text-[#585a2f]",
  active: "border-[#727147]/35 bg-[#dddec9] text-[#585a2f]",
  complete: "border-[#727147]/35 bg-[#dddec9] text-[#585a2f]",
  approved: "border-[#727147]/35 bg-[#dddec9] text-[#585a2f]",
  review: "border-[#9b6a46]/35 bg-[#ead9c9] text-[#854b2d]",
  pending: "border-[#9b6a46]/35 bg-[#ead9c9] text-[#854b2d]",
  processing: "border-[#6d6f70]/35 bg-[#deddd8] text-[#56595a]",
  draft: "border-[#8e8b83]/35 bg-[#e4e1da] text-[#65635e]",
  archived: "border-[#8e8b83]/35 bg-[#e4e1da] text-[#65635e]",
  failed: "border-[#9e4c3d]/35 bg-[#ead0ca] text-[#8a382e]",
};

export function StatusPill({ status, label }: { status: string; label?: string }) {
  const key = status.toLowerCase().replaceAll(" ", "");
  return (
    <span
      className={`inline-flex min-h-6 items-center border px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[0.16em] ${
        statusStyles[key] ?? statusStyles.draft
      }`}
    >
      {label ?? status}
    </span>
  );
}

export function Metric({
  index,
  label,
  value,
  detail,
  trend,
}: {
  index: string;
  label: string;
  value: string;
  detail: string;
  trend?: string;
}) {
  return (
    <article className="group relative min-h-[185px] border-l border-[#bdb9af] px-5 pb-5 pt-4 transition-colors hover:bg-[#e7e3da] sm:px-6">
      <div className="flex items-start justify-between gap-4">
        <span className="text-[9px] tracking-[0.2em] text-[#8a867d]">{index}</span>
        {trend ? (
          <span className="text-[9px] font-medium uppercase tracking-[0.13em] text-[#777342]">{trend}</span>
        ) : null}
      </div>
      <p className="mt-8 font-serif text-[clamp(2.6rem,4vw,4.1rem)] leading-none tracking-[-0.04em]">
        {value}
      </p>
      <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.17em]">{label}</p>
      <p className="mt-1.5 text-[11px] leading-5 text-[#716e67]">{detail}</p>
    </article>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: AdminIconName;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="grid min-h-[360px] place-items-center border border-[#cbc7be] bg-[#e9e6df] px-6 py-14 text-center">
      <div className="max-w-md">
        <AdminIcon className="mx-auto h-7 w-7 text-[#777342]" name={icon} />
        <h2 className="mt-6 font-serif text-3xl tracking-[-0.02em]">{title}</h2>
        <p className="mt-4 text-sm leading-6 text-[#69665f]">{description}</p>
        {action ? <div className="mt-7">{action}</div> : null}
      </div>
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      className="inline-flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#5d5d34] underline decoration-[#9b986d] underline-offset-4 hover:text-[#20211d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#777342]"
      href={href}
    >
      {children}
      <AdminIcon className="h-3.5 w-3.5" name="arrow" />
    </Link>
  );
}
