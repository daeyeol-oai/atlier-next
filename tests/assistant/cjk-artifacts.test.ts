import { PDFDocument, PDFPage } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import { createComparisonReport } from "@/lib/assistant/artifacts/comparison";
import { createInvoicePdf } from "@/lib/assistant/artifacts/invoice";

describe("CJK assistant artifacts", () => {
  it("embeds Korean and Chinese invoice text without WinAnsi failures", async () => {
    const artifact = await createInvoicePdf({
      conversationId: "conversation_cjk_invoice",
      invoiceNumber: "서울-2026-001",
      issuedAt: "2026-06-08T09:00:00.000Z",
      currency: "USD",
      customerName: "김대열",
      customerEmail: "shopper@example.com",
      billingAddress: ["서울특별시 종로구", "精品家具工作室"],
      lines: [
        {
          productId: "product_cjk",
          name: "胡桃木餐桌 월넛 다이닝 테이블",
          quantity: 1,
          unitPriceCents: 425_000,
        },
      ],
      notes: "실제 결제가 아닌 목업 인보이스입니다.",
      locale: "ko",
    });

    const pdf = await PDFDocument.load(artifact.bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe("ATLIER 청구서 서울-2026-001");
    expect(artifact.title).toBe("청구서 서울-2026-001");
    expect(artifact.metadata.locale).toBe("ko");
    expect(artifact.bytes.byteLength).toBeLessThan(1_000_000);
    expect(Buffer.from(artifact.bytes).toString("latin1")).toContain(
      "NotoSansCJKkr",
    );
  });

  it("preserves a localized comparison title in PDF metadata", async () => {
    const artifact = await createComparisonReport({
      conversationId: "conversation_cjk_comparison",
      title: "거실 가구 비교 家具比较",
      createdAt: "2026-06-08T09:00:00.000Z",
      currency: "USD",
      brief: "차분한 독서 공간을 위한 소재와 비례를 비교합니다.",
      candidates: [
        {
          productId: "chair_one",
          name: "오크 라운지 체어",
          priceCents: 180_000,
          materials: ["오크", "가죽"],
          strengths: ["따뜻한 질감"],
          tradeoffs: ["재고 확인 필요"],
          bestFor: "조용한 독서 공간",
        },
        {
          productId: "chair_two",
          name: "胡桃木休闲椅",
          priceCents: 220_000,
          materials: ["胡桃木", "织物"],
          strengths: ["深色木纹"],
          tradeoffs: ["需要确认交期"],
          bestFor: "温暖的客厅",
        },
      ],
      recommendation: "공간의 밝기와 기존 목재 톤을 기준으로 선택하세요.",
      caveats: ["천연 소재의 색상과 결은 제품마다 다를 수 있습니다."],
      format: "pdf",
      locale: "ko",
    });

    const pdf = await PDFDocument.load(artifact.bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(0);
    expect(pdf.getTitle()).toBe("ATLIER 비교 - 거실 가구 비교 家具比较");
    expect(artifact.metadata.locale).toBe("ko");
    expect(artifact.bytes.byteLength).toBeLessThan(1_000_000);
    expect(Buffer.from(artifact.bytes).toString("latin1")).toContain(
      "NotoSansCJKkr",
    );
  });

  it.each([
    {
      locale: "ko" as const,
      title: "청구서 ATL-2026-001",
      labels: [
        "청구서",
        "상품",
        "수량",
        "금액",
        "소계",
        "배송비",
        "세금",
        "합계",
        "메모",
      ],
    },
    {
      locale: "zh" as const,
      title: "发票 ATL-2026-001",
      labels: [
        "发票",
        "商品",
        "数量",
        "金额",
        "小计",
        "运费",
        "税费",
        "合计",
        "备注",
      ],
    },
  ])(
    "renders $locale invoice labels through the CJK font path",
    async ({ locale, title, labels }) => {
      const drawnText: string[] = [];
      const originalDrawText = PDFPage.prototype.drawText;
      const drawText = vi
        .spyOn(PDFPage.prototype, "drawText")
        .mockImplementation(function (this: PDFPage, text, options) {
          drawnText.push(text);
          return originalDrawText.call(this, text, options);
        });

      try {
        const artifact = await createInvoicePdf({
          conversationId: `conversation_${locale}_invoice_labels`,
          invoiceNumber: "ATL-2026-001",
          issuedAt: "2026-06-08T09:00:00.000Z",
          currency: "USD",
          customerName: "Avery Stone",
          billingAddress: ["14 Gallery Lane", "New York, NY 10013"],
          lines: [
            {
              name: "Hida Cord Chair",
              quantity: 1,
              unitPriceCents: 67_000,
            },
          ],
          shippingCents: 9_500,
          taxCents: 6_120,
          notes: "Mock payment record.",
          locale,
        });

        expect(artifact.title).toBe(title);
        expect(artifact.metadata.locale).toBe(locale);
        expect(Buffer.from(artifact.bytes).toString("latin1")).toContain(
          "NotoSansCJKkr",
        );
        expect(drawnText).toEqual(expect.arrayContaining(labels));
      } finally {
        drawText.mockRestore();
      }
    },
  );

  it.each([
    {
      locale: "en" as const,
      language: "en",
      labels: [
        "Price",
        "Materials",
        "Best for",
        "Strengths",
        "Tradeoffs",
        "Recommendation",
        "Caveats",
      ],
    },
    {
      locale: "ko" as const,
      language: "ko",
      labels: [
        "가격",
        "소재",
        "추천 용도",
        "장점",
        "고려 사항",
        "추천",
        "유의 사항",
      ],
    },
    {
      locale: "zh" as const,
      language: "zh-CN",
      labels: ["价格", "材质", "适合", "优势", "权衡", "推荐", "注意事项"],
    },
  ])(
    "localizes $locale comparison HTML labels and language",
    async ({ locale, language, labels }) => {
      const artifact = await createComparisonReport({
        conversationId: `conversation_${locale}_comparison_html`,
        title: "Living room comparison",
        createdAt: "2026-06-08T09:00:00.000Z",
        currency: "USD",
        brief: "A compact comparison.",
        candidates: [
          {
            name: "Hida Cord Chair",
            priceCents: 67_000,
            materials: ["Oak"],
            strengths: [],
            tradeoffs: [],
            bestFor: "Reading rooms",
          },
          {
            name: "Disc Table",
            priceCents: 125_000,
            materials: ["Walnut"],
            strengths: [],
            tradeoffs: [],
            bestFor: "Dining rooms",
          },
        ],
        recommendation: "Confirm dimensions before ordering.",
        caveats: [],
        format: "html",
        locale,
      });
      const html = new TextDecoder().decode(artifact.bytes);

      expect(html).toContain(`<html lang="${language}">`);
      labels.forEach((label) => expect(html).toContain(`>${label}<`));
      expect(artifact.metadata.locale).toBe(locale);
    },
  );
});
