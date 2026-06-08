import en from "../../../messages/en.json";
import ko from "../../../messages/ko.json";
import zh from "../../../messages/zh.json";
import { normalizeLocale } from "./locale";
import {
  defaultLocale,
  type Locale,
  type MessageTree,
  type MessageValue,
} from "./types";

export const messageCatalog = { en, ko, zh } as const;

export function getMessages(locale?: string | null): MessageTree {
  return messageCatalog[normalizeLocale(locale)] as MessageTree;
}

export function flattenMessageKeys(
  messages: MessageTree,
  prefix = "",
): string[] {
  const keys: string[] = [];

  Object.entries(messages).forEach(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isMessageTree(value)) {
      keys.push(...flattenMessageKeys(value, path));
      return;
    }
    keys.push(path);
  });

  return keys.sort();
}

function isMessageTree(value: MessageValue | undefined): value is MessageTree {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function assertMessageParity(
  messagesByLocale: Partial<Record<Locale, MessageTree>> = messageCatalog,
  referenceLocale: Locale = defaultLocale,
): true {
  const referenceMessages = messagesByLocale[referenceLocale];
  if (!referenceMessages) {
    throw new Error(`Missing reference messages for locale "${referenceLocale}".`);
  }

  const referenceKeys = flattenMessageKeys(referenceMessages);
  const referenceSet = new Set(referenceKeys);

  (["en", "ko", "zh"] as const).forEach((locale) => {
    const messages = messagesByLocale[locale];
    if (!messages) throw new Error(`Missing messages for locale "${locale}".`);

    const keys = flattenMessageKeys(messages);
    const keySet = new Set(keys);
    const missing = referenceKeys.filter((key) => !keySet.has(key));
    const extra = keys.filter((key) => !referenceSet.has(key));

    if (missing.length || extra.length) {
      throw new Error(
        `Message key mismatch for "${locale}". Missing: ${missing.join(", ") || "none"}. Extra: ${extra.join(", ") || "none"}.`,
      );
    }
  });

  return true;
}
