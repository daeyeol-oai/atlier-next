import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import {
  createInvoicePdf,
  invoiceInputSchema,
  type InvoiceInput,
} from "@/lib/assistant/artifacts/invoice";

const input: InvoiceInput = {
  conversationId: "conversation_invoice_test",
  invoiceNumber: "ATL/2026 001",
  issuedAt: "2026-06-08T09:00:00.000Z",
  currency: "USD",
  customerName: "Avery Stone",
  customerEmail: "collector@example.com",
  billingAddress: ["14 Gallery Lane", "New York, NY 10013"],
  lines: [
    {
      productId: "prd_hida_chair",
      name: "Hida Cord Chair",
      quantity: 2,
      unitPriceCents: 67_000,
    },
    {
      productId: "prd_akari_lamp",
      name: "Akari Washi Lamp",
      quantity: 1,
      unitPriceCents: 98_000,
    },
  ],
  shippingCents: 9_500,
  taxCents: 19_720,
  notes: "Mock payment received. No charge was captured.",
};

describe("createInvoicePdf", () => {
  it("uses canonical line arithmetic for artifact totals", async () => {
    const artifact = await createInvoicePdf(input);

    expect(artifact).toMatchObject({
      conversationId: input.conversationId,
      kind: "invoice",
      fileName: "atlier-invoice-ATL-2026-001.pdf",
      mimeType: "application/pdf",
      title: "Invoice ATL/2026 001",
      createdAt: input.issuedAt,
      metadata: {
        invoiceNumber: input.invoiceNumber,
        currency: "USD",
        totalCents: 261_220,
      },
    });
    expect(Buffer.from(artifact.bytes.subarray(0, 5)).toString("ascii")).toBe(
      "%PDF-",
    );

    const pdf = await PDFDocument.load(artifact.bytes);
    expect(pdf.getPageCount()).toBe(1);
    expect(pdf.getTitle()).toBe("ATLIER invoice ATL/2026 001");
    expect(pdf.getAuthor()).toBe("ATLIER");
  });

  it("produces the same bytes and content-derived id for the same canonical input", async () => {
    const first = await createInvoicePdf(input);
    const second = await createInvoicePdf(input);

    expect(second.id).toBe(first.id);
    expect(second.bytes).toEqual(first.bytes);
  });

  it("rejects invalid quantities before generating a document", () => {
    expect(() =>
      invoiceInputSchema.parse({
        ...input,
        lines: [{ ...input.lines[0], quantity: 0 }],
      }),
    ).toThrow();
  });

  it("paginates invoices before line items collide with totals or the footer", async () => {
    const lines = Array.from({ length: 16 }, (_, index) => ({
      productId: `product_${index + 1}`,
      name: `Archive furniture piece ${index + 1}`,
      quantity: 1,
      unitPriceCents: 10_000 + index,
    }));
    const artifact = await createInvoicePdf({
      ...input,
      billingAddress: [
        "14 Gallery Lane",
        "Floor 2",
        "New York, NY 10013",
        "United States",
        "Attn. Receiving",
      ],
      lines,
    });

    expect((await PDFDocument.load(artifact.bytes)).getPageCount()).toBe(2);
  });

  it("supports the maximum 40 invoice lines across multiple pages", async () => {
    const lines = Array.from({ length: 40 }, (_, index) => ({
      productId: `product_${index + 1}`,
      name: `Made-to-order furniture piece ${index + 1}`,
      quantity: 1,
      unitPriceCents: 20_000 + index,
    }));
    const artifact = await createInvoicePdf({ ...input, lines });

    expect((await PDFDocument.load(artifact.bytes)).getPageCount()).toBe(3);
    expect(invoiceInputSchema.safeParse({ ...input, lines: [...lines, lines[0]] }).success).toBe(false);
  });
});
