import type { SupportedLocale } from "@/lib/db/types";
import { RequestValidationError } from "@/lib/auth/request";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new RequestValidationError("Enter a valid email address.");
  }
  return email;
}

export function validatePassword(value: unknown): string {
  const password = typeof value === "string" ? value : "";
  if (password.length < 10 || password.length > 128) {
    throw new RequestValidationError("Password must contain 10 to 128 characters.");
  }
  return password;
}

export function validateName(value: unknown): string {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 80) {
    throw new RequestValidationError("Name must contain 2 to 80 characters.");
  }
  return name;
}

export function validateLocale(value: unknown): SupportedLocale {
  return value === "ko" || value === "zh" ? value : "en";
}
