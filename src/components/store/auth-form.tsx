"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { storeCopy } from "@/lib/store/copy";
import { storePath } from "@/lib/store/locale";
import type { StoreLocale } from "@/lib/store/types";

export function AuthForm({
  locale,
  mode,
  redirectTo,
}: {
  locale: StoreLocale;
  mode: "sign-in" | "sign-up";
  redirectTo?: string;
}) {
  const copy = storeCopy[locale];
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const isSignup = mode === "sign-up";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      ...(isSignup
        ? { name: String(form.get("name") ?? ""), locale }
        : {}),
    };

    try {
      const response = await fetch(
        isSignup ? "/api/auth/signup" : "/api/auth/login",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await response.json()) as {
        error?: string | { message?: string };
      };
      if (!response.ok) {
        const message =
          typeof data.error === "string" ? data.error : data.error?.message;
        throw new Error(message || copy.authenticationFailed);
      }
      await fetch("/api/cart/merge", { method: "POST" }).catch(() => undefined);
      window.dispatchEvent(
        new CustomEvent("atelier:auth-changed", {
          detail: { status: "signed-in" },
        }),
      );
      router.push(redirectTo || storePath(locale, "/account"));
      router.refresh();
    } catch (authError) {
      setError(
        authError instanceof Error ? authError.message : copy.authenticationFailed,
      );
      setSubmitting(false);
    }
  };

  return (
    <main className="qm-auth-page">
      <section className="qm-auth-editorial">
        <p className="qm-kicker">{copy.accountEdition}</p>
        <h1>{isSignup ? copy.createAccountTitle : copy.signInTitle}</h1>
        <p>{isSignup ? copy.createAccountBody : copy.signInBody}</p>
      </section>
      <section className="qm-auth-form-panel">
        <form onSubmit={handleSubmit}>
          {isSignup ? (
            <label>
              <span>{copy.name}</span>
              <input autoComplete="name" name="name" required />
            </label>
          ) : null}
          <label>
            <span>{copy.email}</span>
            <input autoComplete="email" name="email" required type="email" />
          </label>
          <label>
            <span>{copy.password}</span>
            <input
              autoComplete={isSignup ? "new-password" : "current-password"}
              minLength={10}
              name="password"
              required
              type="password"
            />
            <small>{copy.authPasswordHint}</small>
          </label>
          {error ? (
            <p className="qm-form-error" role="alert">
              {error}
            </p>
          ) : null}
          <button className="qm-button qm-button-dark" disabled={submitting} type="submit">
            {submitting
              ? isSignup
                ? copy.creatingAccount
                : copy.signingIn
              : isSignup
                ? copy.createAccount
                : copy.signIn}
          </button>
        </form>
        <p>
          {isSignup ? copy.hasAccount : copy.noAccount}{" "}
          <Link href={storePath(locale, isSignup ? "/auth/sign-in" : "/auth/sign-up")}>
            {isSignup ? copy.signIn : copy.createAccount}
          </Link>
        </p>
      </section>
    </main>
  );
}
