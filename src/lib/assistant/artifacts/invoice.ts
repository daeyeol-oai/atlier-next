import "server-only";

import { STORE_LOCALES, type StoreLocale } from "@/lib/store/types";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { z } from "zod";
import { embedAtlierCjkFont } from "./font";
import { artifactId, safeArtifactFileName } from "./id";
import {
  drawMixedText,
  requiresInternationalFont,
  wrapMixedText,
} from "./pdf-text";
import type { GeneratedArtifact } from "./types";

export const invoiceLineSchema = z.object({
  name: z.string().trim().min(1).max(180),
  quantity: z.number().int().positive().max(100),
  unitPriceCents: z.number().int().nonnegative(),
  productId: z.string().max(128).optional(),
});

export const invoiceInputSchema = z.object({
  conversationId: z.string().min(1),
  invoiceNumber: z.string().min(1).max(80),
  issuedAt: z.string().datetime(),
  currency: z.string().length(3).default("USD"),
  customerName: z.string().trim().min(1).max(180),
  customerEmail: z.string().email().optional(),
  billingAddress: z.array(z.string().min(1).max(180)).max(5).default([]),
  lines: z.array(invoiceLineSchema).min(1).max(40),
  shippingCents: z.number().int().nonnegative().default(0),
  taxCents: z.number().int().nonnegative().default(0),
  includeTaxBreakdown: z.boolean().default(true),
  notes: z.string().max(500).optional(),
  locale: z.enum(STORE_LOCALES).default("en"),
});

type ParsedInvoiceInput = z.input<typeof invoiceInputSchema>;

export type InvoiceInput = Omit<
  ParsedInvoiceInput,
  "billingAddress" | "lines"
> & {
  billingAddress?: readonly string[];
  lines: ReadonlyArray<z.input<typeof invoiceLineSchema>>;
};

type InvoiceCopy = {
  numberLocale: string;
  metadataTitle: string;
  invoice: string;
  invoiceTitle: string;
  issued: string;
  description: string;
  quantity: string;
  amount: string;
  subtotal: string;
  shipping: string;
  tax: string;
  total: string;
  notes: string;
  untitledItem: string;
  footer: string;
};

const invoiceCopy: Record<StoreLocale, InvoiceCopy> = {
  en: {
    numberLocale: "en-US",
    metadataTitle: "invoice",
    invoice: "INVOICE",
    invoiceTitle: "Invoice",
    issued: "Issued",
    description: "DESCRIPTION",
    quantity: "QTY",
    amount: "AMOUNT",
    subtotal: "Subtotal",
    shipping: "Shipping",
    tax: "Tax",
    total: "Total",
    notes: "NOTES",
    untitledItem: "Untitled item",
    footer: "ATLIER · Considered furniture for enduring rooms",
  },
  ko: {
    numberLocale: "ko-KR",
    metadataTitle: "청구서",
    invoice: "청구서",
    invoiceTitle: "청구서",
    issued: "발행일",
    description: "상품",
    quantity: "수량",
    amount: "금액",
    subtotal: "소계",
    shipping: "배송비",
    tax: "세금",
    total: "합계",
    notes: "메모",
    untitledItem: "상품명 없음",
    footer: "ATLIER · 오래도록 함께할 공간을 위한 가구",
  },
  zh: {
    numberLocale: "zh-CN",
    metadataTitle: "发票",
    invoice: "发票",
    invoiceTitle: "发票",
    issued: "开具日期",
    description: "商品",
    quantity: "数量",
    amount: "金额",
    subtotal: "小计",
    shipping: "运费",
    tax: "税费",
    total: "合计",
    notes: "备注",
    untitledItem: "未命名商品",
    footer: "ATLIER · 为经久耐用的空间甄选家具",
  },
};

function money(value: number, currency: string, numberLocale: string) {
  return new Intl.NumberFormat(numberLocale, {
    style: "currency",
    currency,
  }).format(value / 100);
}

function truncate(value: string, length: number) {
  return value.length <= length ? value : `${value.slice(0, length - 1)}…`;
}

function paginateInvoiceLines<T>(lines: readonly T[]) {
  const pages: T[][] = [];
  let offset = 0;

  while (offset < lines.length) {
    const firstPage = pages.length === 0;
    const remaining = lines.length - offset;
    const finalPageCapacity = firstPage ? 13 : 17;
    const pageCapacity = firstPage ? 17 : 21;
    const take = remaining <= finalPageCapacity
      ? remaining
      : Math.min(pageCapacity, remaining - 1);
    pages.push(lines.slice(offset, offset + take));
    offset += take;
  }

  return pages;
}

export async function createInvoicePdf(input: InvoiceInput): Promise<GeneratedArtifact> {
  const data = invoiceInputSchema.parse(input);
  const copy = invoiceCopy[data.locale];
  const pdf = await PDFDocument.create();
  pdf.setTitle(`ATLIER ${copy.metadataTitle} ${data.invoiceNumber}`);
  pdf.setAuthor("ATLIER");
  pdf.setCreator("ATLIER Shopping Assistant");
  pdf.setProducer("ATLIER");
  const deterministicDate = new Date(data.issuedAt);
  pdf.setCreationDate(deterministicDate);
  pdf.setModificationDate(deterministicDate);

  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const medium = await pdf.embedFont(StandardFonts.HelveticaBold);
  const invoiceText = [
    data.invoiceNumber,
    data.customerName,
    data.customerEmail ?? "",
    ...data.billingAddress,
    ...data.lines.map((line) => line.name),
    data.notes ?? "",
    ...Object.values(copy),
  ];
  const international = requiresInternationalFont(invoiceText, regular)
    ? await embedAtlierCjkFont(pdf)
    : regular;
  const charcoal = rgb(0.13, 0.12, 0.1);
  const muted = rgb(0.42, 0.4, 0.36);
  const rule = rgb(0.82, 0.79, 0.73);
  const customerLines = [data.customerEmail, ...data.billingAddress].filter(Boolean) as string[];
  const subtotalCents = data.lines.reduce(
    (sum, line) => sum + line.quantity * line.unitPriceCents,
    0,
  );
  const totals: ReadonlyArray<readonly [string, number]> = [
    [copy.subtotal, subtotalCents],
    [copy.shipping, data.shippingCents],
    ...(data.includeTaxBreakdown ? [[copy.tax, data.taxCents] as const] : []),
    [copy.total, subtotalCents + data.shippingCents + data.taxCents],
  ];
  const linePages = paginateInvoiceLines(data.lines);

  linePages.forEach((lines, pageIndex) => {
    const page = pdf.addPage([595.28, 841.89]);
    const firstPage = pageIndex === 0;
    const finalPage = pageIndex === linePages.length - 1;
    const pageLabel = linePages.length === 1
      ? copy.invoice
      : `${copy.invoice} · ${pageIndex + 1}/${linePages.length}`;

    page.drawText("ATLIER", { x: 48, y: 786, size: 18, font: medium, color: charcoal });
    drawMixedText(page, pageLabel, {
      x: 442,
      y: 786,
      size: 9,
      latin: medium,
      international,
      color: muted,
    });
    page.drawLine({ start: { x: 48, y: 765 }, end: { x: 547, y: 765 }, thickness: 0.75, color: rule });

    if (firstPage) {
      drawMixedText(page, data.customerName, {
        x: 48,
        y: 724,
        size: 12,
        latin: regular,
        international,
        color: charcoal,
      });
      customerLines.forEach((line, index) => {
        drawMixedText(page, truncate(line, 72), {
          x: 48,
          y: 704 - index * 14,
          size: 9,
          latin: regular,
          international,
          color: muted,
        });
      });
      drawMixedText(page, `${copy.invoiceTitle} ${data.invoiceNumber}`, {
        x: 382,
        y: 724,
        size: 10,
        latin: regular,
        international,
        color: charcoal,
      });
      drawMixedText(page, `${copy.issued} ${data.issuedAt.slice(0, 10)}`, {
        x: 382,
        y: 705,
        size: 9,
        latin: regular,
        international,
        color: muted,
      });
    }

    const lastCustomerLineY = customerLines.length > 0
      ? 704 - (customerLines.length - 1) * 14
      : 704;
    const tableY = firstPage ? Math.min(624, lastCustomerLineY - 40) : 708;
    page.drawLine({ start: { x: 48, y: tableY + 22 }, end: { x: 547, y: tableY + 22 }, thickness: 0.75, color: rule });
    drawMixedText(page, copy.description, {
      x: 48,
      y: tableY + 6,
      size: 8,
      latin: medium,
      international,
      color: muted,
    });
    drawMixedText(page, copy.quantity, {
      x: 390,
      y: tableY + 6,
      size: 8,
      latin: medium,
      international,
      color: muted,
    });
    drawMixedText(page, copy.amount, {
      x: 476,
      y: tableY + 6,
      size: 8,
      latin: medium,
      international,
      color: muted,
    });

    let y = tableY - 25;
    for (const line of lines) {
      const amount = line.quantity * line.unitPriceCents;
      const wrappedName = wrapMixedText(
        line.name,
        regular,
        international,
        10,
        320,
      );
      const displayName = wrappedName.length > 1
        ? `${wrappedName[0].slice(0, -1)}…`
        : (wrappedName[0] ?? copy.untitledItem);
      drawMixedText(page, displayName, {
        x: 48,
        y,
        size: 10,
        latin: regular,
        international,
        color: charcoal,
      });
      page.drawText(String(line.quantity), { x: 395, y, size: 10, font: regular, color: charcoal });
      const amountText = money(amount, data.currency, copy.numberLocale);
      page.drawText(amountText, {
        x: 547 - regular.widthOfTextAtSize(amountText, 10),
        y,
        size: 10,
        font: regular,
        color: charcoal,
      });
      y -= 26;
    }

    if (finalPage) {
      page.drawLine({ start: { x: 48, y: y + 10 }, end: { x: 547, y: y + 10 }, thickness: 0.75, color: rule });
      totals.forEach(([label, value], index) => {
        const lineY = y - 12 - index * 22;
        const finalTotal = index === totals.length - 1;
        drawMixedText(page, label, {
          x: 390,
          y: lineY,
          size: finalTotal ? 10 : 9,
          latin: finalTotal ? medium : regular,
          international,
          color: finalTotal ? charcoal : muted,
        });
        const totalText = money(value, data.currency, copy.numberLocale);
        const totalFont = finalTotal ? medium : regular;
        const totalSize = finalTotal ? 10 : 9;
        page.drawText(totalText, {
          x: 547 - totalFont.widthOfTextAtSize(totalText, totalSize),
          y: lineY,
          size: totalSize,
          font: totalFont,
          color: finalTotal ? charcoal : muted,
        });
      });

      if (data.notes) {
        const notesLabelY = y - 12 - totals.length * 22 - 20;
        drawMixedText(page, copy.notes, {
          x: 48,
          y: notesLabelY,
          size: 8,
          latin: medium,
          international,
          color: muted,
        });
        wrapMixedText(data.notes, regular, international, 9, 499)
          .slice(0, 2)
          .forEach((line, index) => {
            drawMixedText(page, line, {
              x: 48,
              y: notesLabelY - 17 - index * 14,
              size: 9,
              latin: regular,
              international,
              color: charcoal,
            });
          });
      }
    }

    drawMixedText(page, copy.footer, {
      x: 48,
      y: 32,
      size: 8,
      latin: regular,
      international,
      color: muted,
    });
  });

  const bytes = new Uint8Array(await pdf.save({ useObjectStreams: false }));
  const id = artifactId("invoice", bytes);
  const fileStem = safeArtifactFileName(data.invoiceNumber) || id;

  return {
    id,
    conversationId: data.conversationId,
    kind: "invoice",
    fileName: `atlier-invoice-${fileStem}.pdf`,
    mimeType: "application/pdf",
    title: `${copy.invoiceTitle} ${data.invoiceNumber}`,
    createdAt: data.issuedAt,
    bytes,
    metadata: {
      invoiceNumber: data.invoiceNumber,
      currency: data.currency,
      totalCents: subtotalCents + data.shippingCents + data.taxCents,
      locale: data.locale,
    },
  };
}
