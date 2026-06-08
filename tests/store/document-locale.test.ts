import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  DOCUMENT_LOCALE_HEADER,
  getDocumentLanguageTag,
  getDocumentLocaleFromPathname,
} from "@/lib/store/document-locale";
import { proxy } from "@/proxy";

describe("document locale routing", () => {
  it("derives supported locales from the first URL segment", () => {
    expect(getDocumentLocaleFromPathname("/en/shop")).toBe("en");
    expect(getDocumentLocaleFromPathname("/ko/product/oak-chair")).toBe("ko");
    expect(getDocumentLocaleFromPathname("/zh/cart")).toBe("zh");
  });

  it("defaults non-storefront routes to English", () => {
    expect(getDocumentLocaleFromPathname("/")).toBe("en");
    expect(getDocumentLocaleFromPathname("/admin/products")).toBe("en");
    expect(getDocumentLocaleFromPathname("/fr/shop")).toBe("en");
  });

  it("maps locales to valid document language tags", () => {
    expect(DOCUMENT_LOCALE_HEADER).toBe("x-atlier-document-locale");
    expect(getDocumentLanguageTag("en")).toBe("en");
    expect(getDocumentLanguageTag("ko")).toBe("ko");
    expect(getDocumentLanguageTag("zh")).toBe("zh-CN");
    expect(getDocumentLanguageTag("invalid")).toBe("en");
    expect(getDocumentLanguageTag(null)).toBe("en");
  });

  it("forwards the pathname locale to the root layout request header", () => {
    const response = proxy(new NextRequest("https://atlier.test/ko/shop"));

    expect(response.headers.get("x-middleware-override-headers")).toContain(
      DOCUMENT_LOCALE_HEADER,
    );
    expect(
      response.headers.get(`x-middleware-request-${DOCUMENT_LOCALE_HEADER}`),
    ).toBe("ko");
  });
});
