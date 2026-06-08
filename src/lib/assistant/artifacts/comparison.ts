import "server-only";

import { STORE_LOCALES, type StoreLocale } from "@/lib/store/types";
import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { z } from "zod";
import { embedAtlierCjkFont } from "./font";
import { artifactId, safeArtifactFileName } from "./id";
import {
  drawMixedText,
  requiresInternationalFont,
  wrapMixedText,
} from "./pdf-text";
import type { GeneratedArtifact } from "./types";

export const comparisonCandidateSchema = z.object({
  name: z.string().min(1).max(180),
  productId: z.string().max(128).optional(),
  priceCents: z.number().int().nonnegative().optional(),
  materials: z.array(z.string().min(1).max(100)).max(12).default([]),
  strengths: z.array(z.string().min(1).max(240)).max(10).default([]),
  tradeoffs: z.array(z.string().min(1).max(240)).max(10).default([]),
  bestFor: z.string().min(1).max(300),
});

export const comparisonReportInputSchema = z.object({
  conversationId: z.string().min(1),
  title: z.string().min(1).max(180),
  createdAt: z.string().datetime(),
  currency: z.string().length(3).default("USD"),
  brief: z.string().min(1).max(1000),
  candidates: z.array(comparisonCandidateSchema).min(2).max(8),
  recommendation: z.string().min(1).max(1200),
  caveats: z.array(z.string().min(1).max(300)).max(10).default([]),
  format: z.enum(["html", "pdf"]).default("html"),
  locale: z.enum(STORE_LOCALES).default("en"),
});

export type ComparisonReportInput = z.input<typeof comparisonReportInputSchema>;

type ComparisonCopy = {
  documentLanguage: string;
  numberLocale: string;
  metadataTitle: string;
  brand: string;
  price: string;
  materials: string;
  bestFor: string;
  strengths: string;
  tradeoffs: string;
  notAvailable: string;
  notSpecified: string;
  noneNoted: string;
  recommendation: string;
  caveats: string;
  preparedBy: string;
  prepared: string;
};

const comparisonCopy: Record<StoreLocale, ComparisonCopy> = {
  en: {
    documentLanguage: "en",
    numberLocale: "en-US",
    metadataTitle: "comparison",
    brand: "ATLIER / COMPARISON",
    price: "Price",
    materials: "Materials",
    bestFor: "Best for",
    strengths: "Strengths",
    tradeoffs: "Tradeoffs",
    notAvailable: "Not available",
    notSpecified: "Not specified",
    noneNoted: "None noted",
    recommendation: "Recommendation",
    caveats: "Caveats",
    preparedBy: "Prepared by the ATLIER shopping assistant",
    prepared: "Prepared",
  },
  ko: {
    documentLanguage: "ko",
    numberLocale: "ko-KR",
    metadataTitle: "비교",
    brand: "ATLIER / 비교",
    price: "가격",
    materials: "소재",
    bestFor: "추천 용도",
    strengths: "장점",
    tradeoffs: "고려 사항",
    notAvailable: "정보 없음",
    notSpecified: "미지정",
    noneNoted: "없음",
    recommendation: "추천",
    caveats: "유의 사항",
    preparedBy: "ATLIER 쇼핑 어시스턴트가 준비함",
    prepared: "작성일",
  },
  zh: {
    documentLanguage: "zh-CN",
    numberLocale: "zh-CN",
    metadataTitle: "对比",
    brand: "ATLIER / 对比",
    price: "价格",
    materials: "材质",
    bestFor: "适合",
    strengths: "优势",
    tradeoffs: "权衡",
    notAvailable: "暂无",
    notSpecified: "未注明",
    noneNoted: "无",
    recommendation: "推荐",
    caveats: "注意事项",
    preparedBy: "由 ATLIER 购物助手准备",
    prepared: "制作日期",
  },
};

function money(
  value: number | undefined,
  currency: string,
  copy: ComparisonCopy,
) {
  if (value === undefined) return copy.notAvailable;
  return new Intl.NumberFormat(copy.numberLocale, {
    style: "currency",
    currency,
  }).format(value / 100);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return entities[character] as string;
  });
}

function htmlList(lines: string[], emptyLabel: string) {
  return lines.length
    ? `<ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`
    : `<p class="muted">${escapeHtml(emptyLabel)}</p>`;
}

function createHtml(data: z.output<typeof comparisonReportInputSchema>) {
  const copy = comparisonCopy[data.locale];
  const cards = data.candidates
    .map(
      (candidate, index) => `<article class="candidate">
        <div class="number">0${index + 1}</div>
        <h2>${escapeHtml(candidate.name)}</h2>
        <dl>
          <div><dt>${escapeHtml(copy.price)}</dt><dd>${escapeHtml(money(candidate.priceCents, data.currency, copy))}</dd></div>
          <div><dt>${escapeHtml(copy.materials)}</dt><dd>${escapeHtml(candidate.materials.join(", ") || copy.notSpecified)}</dd></div>
          <div><dt>${escapeHtml(copy.bestFor)}</dt><dd>${escapeHtml(candidate.bestFor)}</dd></div>
        </dl>
        <div class="columns">
          <section><h3>${escapeHtml(copy.strengths)}</h3>${htmlList(candidate.strengths, copy.noneNoted)}</section>
          <section><h3>${escapeHtml(copy.tradeoffs)}</h3>${htmlList(candidate.tradeoffs, copy.noneNoted)}</section>
        </div>
      </article>`,
    )
    .join("");

  return `<!doctype html>
<html lang="${copy.documentLanguage}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(data.title)}</title>
<style>
:root{color-scheme:light;--paper:#f4f0e8;--ink:#24211d;--muted:#746e64;--rule:#c9c0b2;--white:#fbfaf7}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.65 Arial,sans-serif}
main{width:min(980px,calc(100% - 40px));margin:0 auto;padding:72px 0 96px}.brand{font-size:13px;font-weight:700;letter-spacing:.18em}
header{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin:70px 0 72px;border-top:1px solid var(--rule);padding-top:28px}
h1{margin:0;font:400 clamp(42px,8vw,86px)/.96 Georgia,serif;letter-spacing:-.04em}header p{margin:0;color:var(--muted);font-size:17px}
.candidate{background:var(--white);padding:34px;margin-bottom:18px}.number{color:var(--muted);font-size:11px;letter-spacing:.15em}
h2{font:400 36px/1.1 Georgia,serif;margin:14px 0 26px}dl{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;margin:0 0 34px;padding-bottom:30px;border-bottom:1px solid var(--rule)}
dt,h3{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}dd{margin:6px 0 0}.columns{display:grid;grid-template-columns:1fr 1fr;gap:48px}
ul{margin:12px 0 0;padding-left:18px}.summary{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:62px;border-top:1px solid var(--rule);padding-top:32px}
.summary h2{font-size:28px}.muted,footer{color:var(--muted)}footer{margin-top:80px;font-size:11px;letter-spacing:.08em}
@media(max-width:700px){header,.columns,.summary,dl{grid-template-columns:1fr}header{gap:28px}.candidate{padding:24px}}
@media print{body{background:white}main{width:auto;padding:32px}.candidate{break-inside:avoid;border:1px solid var(--rule)}}
</style>
</head>
<body><main>
<div class="brand">${escapeHtml(copy.brand)}</div>
<header><h1>${escapeHtml(data.title)}</h1><p>${escapeHtml(data.brief)}</p></header>
${cards}
<section class="summary"><div><h2>${escapeHtml(copy.recommendation)}</h2><p>${escapeHtml(data.recommendation)}</p></div><div><h2>${escapeHtml(copy.caveats)}</h2>${htmlList(data.caveats, copy.noneNoted)}</div></section>
<footer>${escapeHtml(copy.preparedBy)} · ${escapeHtml(data.createdAt.slice(0, 10))}</footer>
</main></body></html>`;
}

async function createPdf(data: z.output<typeof comparisonReportInputSchema>) {
  const copy = comparisonCopy[data.locale];
  const pdf = await PDFDocument.create();
  const createdAt = new Date(data.createdAt);
  pdf.setTitle(`ATLIER ${copy.metadataTitle} - ${data.title}`);
  pdf.setAuthor("ATLIER");
  pdf.setCreator("ATLIER Shopping Assistant");
  pdf.setProducer("ATLIER");
  pdf.setCreationDate(createdAt);
  pdf.setModificationDate(createdAt);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const reportText = [
    data.title,
    data.brief,
    data.recommendation,
    ...data.caveats,
    ...data.candidates.flatMap((candidate) => [
      candidate.name,
      ...candidate.materials,
      candidate.bestFor,
      ...candidate.strengths,
      ...candidate.tradeoffs,
    ]),
    ...Object.values(copy),
  ];
  const international = requiresInternationalFont(reportText, regular)
    ? await embedAtlierCjkFont(pdf)
    : regular;
  const charcoal = rgb(0.14, 0.13, 0.11);
  const muted = rgb(0.43, 0.4, 0.35);
  const rule = rgb(0.8, 0.76, 0.69);

  let page!: PDFPage;
  let y = 0;
  const newPage = () => {
    page = pdf.addPage([595.28, 841.89]);
    y = 790;
    drawMixedText(page, copy.brand, {
      x: 48,
      y,
      size: 9,
      latin: bold,
      international,
      color: muted,
    });
    y -= 30;
  };
  const ensure = (needed = 60) => {
    if (y < needed) newPage();
  };
  const paragraph = (value: string, options?: { size?: number; indent?: number }) => {
    const size = options?.size ?? 9.5;
    const indent = options?.indent ?? 0;
    for (const line of wrapMixedText(
      value,
      regular,
      international,
      size,
      499 - indent,
    )) {
      ensure(70);
      drawMixedText(page, line, {
        x: 48 + indent,
        y,
        size,
        latin: regular,
        international,
        color: charcoal,
      });
      y -= size + 5;
    }
    y -= 7;
  };

  newPage();
  for (const line of wrapMixedText(data.title, regular, international, 27, 499)) {
    drawMixedText(page, line, {
      x: 48,
      y,
      size: 27,
      latin: regular,
      international,
      color: charcoal,
    });
    y -= 31;
  }
  y -= 10;
  paragraph(data.brief, { size: 11 });
  page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 0.75, color: rule });
  y -= 28;

  data.candidates.forEach((candidate, index) => {
    ensure(230);
    page.drawText(`0${index + 1}`, { x: 48, y, size: 8, font: bold, color: muted });
    y -= 20;
    paragraph(candidate.name, {
      size: 19,
    });
    paragraph(`${copy.price}: ${money(candidate.priceCents, data.currency, copy)}`);
    paragraph(`${copy.materials}: ${candidate.materials.join(", ") || copy.notSpecified}`);
    paragraph(`${copy.bestFor}: ${candidate.bestFor}`);
    drawMixedText(page, copy.strengths, {
      x: 48,
      y,
      size: 8,
      latin: bold,
      international,
      color: muted,
    });
    y -= 16;
    (candidate.strengths.length ? candidate.strengths : [copy.noneNoted]).forEach((line) => paragraph(`- ${line}`, { indent: 8 }));
    drawMixedText(page, copy.tradeoffs, {
      x: 48,
      y,
      size: 8,
      latin: bold,
      international,
      color: muted,
    });
    y -= 16;
    (candidate.tradeoffs.length ? candidate.tradeoffs : [copy.noneNoted]).forEach((line) => paragraph(`- ${line}`, { indent: 8 }));
    y -= 8;
    page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 0.5, color: rule });
    y -= 24;
  });

  ensure(180);
  drawMixedText(page, copy.recommendation, {
    x: 48,
    y,
    size: 8,
    latin: bold,
    international,
    color: muted,
  });
  y -= 19;
  paragraph(data.recommendation, { size: 11 });
  drawMixedText(page, copy.caveats, {
    x: 48,
    y,
    size: 8,
    latin: bold,
    international,
    color: muted,
  });
  y -= 19;
  (data.caveats.length ? data.caveats : [copy.noneNoted]).forEach((line) => paragraph(`- ${line}`));

  for (const currentPage of pdf.getPages()) {
    drawMixedText(currentPage, `${copy.prepared} ${data.createdAt.slice(0, 10)}`, {
      x: 48,
      y: 34,
      size: 7.5,
      latin: regular,
      international,
      color: muted,
    });
  }
  return new Uint8Array(await pdf.save({ useObjectStreams: false }));
}

export async function createComparisonReport(
  input: ComparisonReportInput,
): Promise<GeneratedArtifact> {
  const data = comparisonReportInputSchema.parse(input);
  const bytes =
    data.format === "pdf"
      ? await createPdf(data)
      : new TextEncoder().encode(createHtml(data));
  const id = artifactId("comparison", bytes);
  const fileStem = safeArtifactFileName(data.title.toLowerCase()) || id;

  return {
    id,
    conversationId: data.conversationId,
    kind: "comparison_report",
    fileName: `${fileStem}.${data.format}`,
    mimeType:
      data.format === "pdf"
        ? "application/pdf"
        : "text/html; charset=utf-8",
    title: data.title,
    createdAt: data.createdAt,
    bytes,
    metadata: {
      candidateCount: data.candidates.length,
      currency: data.currency,
      format: data.format,
      locale: data.locale,
    },
  };
}
