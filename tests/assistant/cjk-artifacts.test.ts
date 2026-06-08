import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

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
    });

    const pdf = await PDFDocument.load(artifact.bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe("ATLIER invoice 서울-2026-001");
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
    });

    const pdf = await PDFDocument.load(artifact.bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(0);
    expect(pdf.getTitle()).toBe("ATLIER comparison - 거실 가구 비교 家具比较");
    expect(artifact.bytes.byteLength).toBeLessThan(1_000_000);
    expect(Buffer.from(artifact.bytes).toString("latin1")).toContain(
      "NotoSansCJKkr",
    );
  });
});
