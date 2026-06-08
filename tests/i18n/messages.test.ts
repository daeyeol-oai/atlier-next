import { describe, expect, it } from "vitest";

import {
  assertMessageParity,
  flattenMessageKeys,
  getMessages,
  messageCatalog,
} from "@/lib/catalog/messages";
import { normalizeLocale } from "@/lib/catalog/locale";
import { defaultLocale, locales, type MessageTree } from "@/lib/catalog/types";

function stringEntries(tree: MessageTree, prefix = ""): Array<[string, string]> {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return stringEntries(value as MessageTree, path);
    }
    return typeof value === "string" ? [[path, value] as [string, string]] : [];
  });
}

describe("complete UI message catalog", () => {
  it("keeps exact key parity across English, Korean, and Simplified Chinese", () => {
    expect(assertMessageParity()).toBe(true);

    const englishKeys = flattenMessageKeys(messageCatalog.en);
    expect(englishKeys.length).toBeGreaterThan(300);
    expect(englishKeys).toEqual(flattenMessageKeys(messageCatalog.ko));
    expect(englishKeys).toEqual(flattenMessageKeys(messageCatalog.zh));
    expect(englishKeys).toEqual(
      expect.arrayContaining([
        "home.hero.title",
        "admin.productStudio.generate",
        "admin.improvements.submit",
        "assistant.developerMode",
        "assistant.downloadArtifact",
        "checkout.mockBadge",
      ]),
    );
  });

  it("contains no empty display strings in any locale", () => {
    for (const locale of locales) {
      for (const [, value] of stringEntries(messageCatalog[locale])) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it("keeps editorial titles semantic and free from forced HTML or newline breaks", () => {
    for (const locale of locales) {
      for (const [path, value] of stringEntries(messageCatalog[locale])) {
        if (!/(^|\.)(title|heading)$/.test(path)) continue;
        expect(value, `${locale}:${path}`).not.toMatch(/\r|\n|<br\s*\/?\s*>/i);
      }
    }
  });
});

describe("locale fallback", () => {
  it("uses English by default and normalizes regional language tags", () => {
    expect(defaultLocale).toBe("en");
    expect(normalizeLocale(undefined)).toBe("en");
    expect(normalizeLocale("en-US")).toBe("en");
    expect(normalizeLocale("ko-KR")).toBe("ko");
    expect(normalizeLocale("zh-CN")).toBe("zh");
    expect(normalizeLocale("fr-FR")).toBe("en");
    expect(getMessages()).toBe(messageCatalog.en);
    expect(getMessages("ko-KR")).toBe(messageCatalog.ko);
    expect(getMessages("zh-CN")).toBe(messageCatalog.zh);
  });
});
