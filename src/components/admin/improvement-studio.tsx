"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  adoptServerImprovementKey,
  getOrCreateImprovementAttempt,
  type ImprovementIdempotencyAttempt,
} from "@/lib/github/idempotency";
import { AdminIcon } from "./icons";
import { StatusPill } from "./admin-ui";

interface IssuePreview {
  id: string;
  status: string;
  issueNumber: number | null;
  issueUrl: string | null;
  title: string;
  summary: string;
  impact: string;
  scope: string[];
  acceptanceCriteria: string[];
  spec?: string | null;
}

interface ImprovementApiRequest {
  id: string;
  prompt?: string;
  status?: string;
  issueNumber?: number | null;
  issueUrl?: string | null;
  title?: string | null;
  specTitle?: string | null;
  spec?: string | null;
  preview?: { title?: string; body?: string };
  createdAt?: string;
}

interface ImprovementApiResponse {
  request?: ImprovementApiRequest;
  idempotencyKey?: string;
  configuration?: { githubConfigured?: boolean };
  error?: { message?: string };
}

function makeLocalPreview(prompt: string): IssuePreview {
  const sentence = prompt.trim().replace(/\s+/g, " ");
  const title = sentence.length > 72 ? `${sentence.slice(0, 69).trim()}...` : sentence;
  return {
    id: `local-${Date.now()}`,
    status: "QUEUED",
    issueNumber: null,
    issueUrl: null,
    title,
    summary: sentence,
    impact: "Reduce hesitation and make the storefront task easier to complete across supported devices and languages.",
    scope: [
      "Document the affected customer journey and current friction.",
      "Specify responsive behavior for desktop, tablet, and mobile.",
      "Cover English, Korean, and Simplified Chinese copy states.",
      "Add focused acceptance tests and accessibility checks.",
    ],
    acceptanceCriteria: [
      "The intended storefront task can be completed without hidden or ambiguous controls.",
      "The experience remains usable at 320 px and with keyboard-only navigation.",
      "All new interface copy has EN, KO, and ZH message parity.",
      "The implementation includes regression coverage for the changed flow.",
    ],
  };
}

export function ImprovementStudio() {
  const [prompt, setPrompt] = useState("");
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<IssuePreview | null>(null);
  const [triageReady, setTriageReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recentRequests, setRecentRequests] = useState<Array<{ issue: string; title: string; status: string; date: string }>>([]);
  const [recentState, setRecentState] = useState<"loading" | "ready" | "error">("loading");
  const idempotencyAttempt = useRef<ImprovementIdempotencyAttempt | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/improvements?limit=6&refresh=true", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() as Promise<{ requests?: ImprovementApiRequest[] }> : null)
      .then((payload) => {
        if (cancelled) return;
        if (!payload) {
          setRecentState("error");
          return;
        }
        setRecentRequests((payload.requests ?? []).map((request) => ({
          issue: request.issueNumber ? `#${request.issueNumber}` : request.id.slice(0, 8),
          title: request.title || request.preview?.title || request.prompt || "Improvement request",
          status: request.status === "SPEC_READY" ? "Complete" : request.status === "FAILED" ? "Failed" : "Review",
          date: request.createdAt ? new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit" }).format(new Date(request.createdAt)) : "Recent",
        })));
        setRecentState("ready");
      })
      .catch(() => {
        if (!cancelled) setRecentState("error");
      });
    return () => { cancelled = true; };
  }, []);

  async function createIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!prompt.trim()) return;
    setCreating(true);
    setError(null);
    setTriageReady(false);

    const local = makeLocalPreview(prompt);
    const attempt = getOrCreateImprovementAttempt(
      idempotencyAttempt.current,
      prompt,
      () => globalThis.crypto.randomUUID(),
    );
    idempotencyAttempt.current = attempt;
    try {
      const response = await fetch("/api/admin/improvements", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "Idempotency-Key": attempt.key,
        },
        body: JSON.stringify({ prompt: attempt.prompt }),
      });
      const payload = (await response.json().catch(() => ({}))) as ImprovementApiResponse;
      idempotencyAttempt.current = adoptServerImprovementKey(
        attempt,
        response.headers.get("Idempotency-Key") || payload.idempotencyKey,
      );
      if (!response.ok) {
        throw new Error(payload.error?.message || "The improvement endpoint returned an error.");
      }
      const request = payload.request;
      const created = {
        ...local,
        id: request?.id ?? local.id,
        status: request?.status ?? local.status,
        issueNumber: request?.issueNumber ?? null,
        issueUrl: request?.issueUrl ?? null,
        title: request?.specTitle || request?.title || request?.preview?.title || local.title,
        summary: request?.preview?.body ?? local.summary,
        spec: request?.spec ?? null,
      };
      setPreview(created);
      setTriageReady(created.status === "SPEC_READY");
      if (created.status === "DRAFT" || payload.configuration?.githubConfigured === false) {
        setError(
          "The request was saved locally, but GitHub is not configured. Configure the integration and submit again to retry with the same request key.",
        );
      }
      setRecentRequests((current) => [{
        issue: created.issueNumber ? `#${created.issueNumber}` : created.id.slice(0, 8),
        title: created.title,
        status: created.status === "SPEC_READY" ? "Complete" : "Review",
        date: "Now",
      }, ...current.filter((item) => item.issue !== created.id.slice(0, 8))].slice(0, 6));
      if (request?.id && ["ISSUE_CREATED", "TRIAGING"].includes(request.status ?? "")) {
        void pollTriage(request.id, created, 0);
      }
    } catch (caught) {
      setPreview(local);
      setError(
        caught instanceof Error
          ? caught.message
          : "The improvement request could not be submitted. Retry with the saved request key.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function pollTriage(id: string, current: IssuePreview, attempt: number): Promise<void> {
    if (attempt >= 60) return;
    await new Promise((resolve) => globalThis.setTimeout(resolve, 3_000));
    try {
      const response = await fetch(`/api/admin/improvements/${id}`, { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as { request?: ImprovementApiRequest };
      const request = payload.request;
      if (!request) return;
      const next: IssuePreview = {
        ...current,
        status: request.status ?? current.status,
        issueNumber: request.issueNumber ?? current.issueNumber,
        issueUrl: request.issueUrl ?? current.issueUrl,
        title: request.specTitle || request.title || request.preview?.title || current.title,
        summary: request.preview?.body ?? current.summary,
        spec: request.spec ?? current.spec,
      };
      setPreview(next);
      const ready = next.status === "SPEC_READY";
      setTriageReady(ready);
      if (!ready && next.status !== "FAILED") void pollTriage(id, next, attempt + 1);
    } catch {
      // The request remains persisted; a later page load can refresh its GitHub state.
    }
  }

  return (
    <div className="mt-9 grid gap-12 xl:grid-cols-[minmax(0,1.25fr)_minmax(330px,.7fr)]">
      <div>
        <form className="border-t border-[#bdb9af] pt-7" onSubmit={createIssue}>
          <div className="flex items-start justify-between gap-5">
            <div>
              <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">Plain-language intake</p>
              <h2 className="mt-4 max-w-[15ch] font-serif text-[clamp(2rem,4vw,3.8rem)] leading-[1.02] tracking-[-0.035em]">
                Say what should feel better.
              </h2>
            </div>
            <AdminIcon className="hidden h-8 w-8 text-[#777342] sm:block" name="improvements" />
          </div>
          <label className="mt-9 block">
            <span className="mb-3 block text-[9px] font-semibold uppercase tracking-[0.18em] text-[#66635c]">What should we improve?</span>
            <textarea
              className="min-h-[180px] w-full resize-y border border-[#aaa69c] bg-[#f5f2ec] px-5 py-5 font-serif text-xl leading-8 outline-none placeholder:text-[#9a968d] focus:border-[#777342]"
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Example: Make it easier to compare material options on smaller screens, especially when the product names are longer in Korean."
              required
              value={prompt}
            />
          </label>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-lg text-[11px] leading-5 text-[#77736b]">The request is converted into a structured GitHub issue, labeled for triage, and expanded into an implementation-ready specification.</p>
            <button
              className="inline-flex min-h-12 items-center gap-3 bg-[#24251f] px-6 py-3 text-[10px] font-semibold uppercase tracking-[0.19em] text-[#f5f1e8] transition-colors hover:bg-[#777342] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={creating || !prompt.trim()}
              type="submit"
            >
              <AdminIcon className={creating ? "h-4 w-4 animate-pulse" : "h-4 w-4"} name="external" />
              {creating ? "Creating issue" : "Create improvement issue"}
            </button>
          </div>
        </form>

        {error ? <p className="mt-5 border-l-2 border-[#9b6a46] bg-[#ead9c9] px-4 py-3 text-xs leading-5 text-[#7b4429]">{error}</p> : null}

        {preview ? (
          <section aria-live="polite" className="mt-10 border-t border-[#bdb9af] pt-7">
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div>
                <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">Proposed specification</p>
                <h2 className="mt-4 max-w-[22ch] text-balance font-serif text-3xl leading-tight tracking-[-0.025em]">{preview.title}</h2>
              </div>
              <StatusPill label={triageReady ? "Specification ready" : "Awaiting triage"} status={triageReady ? "Complete" : "Pending"} />
            </div>

            <div className="mt-7 grid gap-8 border-y border-[#cbc7be] py-7 md:grid-cols-2">
              <div>
                <h3 className="text-[9px] font-semibold uppercase tracking-[0.18em]">Problem and intent</h3>
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-[#65625b]">{preview.summary}</p>
                <h3 className="mt-7 text-[9px] font-semibold uppercase tracking-[0.18em]">Expected impact</h3>
                <p className="mt-3 text-sm leading-6 text-[#65625b]">{preview.impact}</p>
              </div>
              <div>
                <h3 className="text-[9px] font-semibold uppercase tracking-[0.18em]">Scope</h3>
                <ul className="mt-3 space-y-3 text-xs leading-5 text-[#65625b]">
                  {preview.scope.map((item, index) => <li className="grid grid-cols-[24px_1fr] gap-2" key={item}><span className="font-serif text-[#777342]">0{index + 1}</span>{item}</li>)}
                </ul>
                <h3 className="mt-7 text-[9px] font-semibold uppercase tracking-[0.18em]">Acceptance criteria</h3>
                <ul className="mt-3 space-y-3 text-xs leading-5 text-[#65625b]">
                  {preview.acceptanceCriteria.map((item) => <li className="flex gap-3" key={item}><span aria-hidden="true" className="mt-1 h-3 w-3 shrink-0 border border-[#777342]" />{item}</li>)}
                </ul>
              </div>
            </div>
            {preview.spec ? (
              <div className="mt-7 border border-[#bdb9af] bg-[#f3f0e9] p-5">
                <h3 className="text-[9px] font-semibold uppercase tracking-[0.18em]">Triaged specification</h3>
                <pre className="mt-4 whitespace-pre-wrap font-sans text-xs leading-6 text-[#5f5c55]">{preview.spec}</pre>
              </div>
            ) : null}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-[9px] uppercase tracking-[0.16em] text-[#7c7971]">Request {preview.id} / {preview.status}</p>
              {preview.issueUrl ? (
                <a className="inline-flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-[#5d5d34] underline underline-offset-4" href={preview.issueUrl} rel="noreferrer" target="_blank">Open issue {preview.issueNumber ? `#${preview.issueNumber}` : ""}<AdminIcon className="h-3.5 w-3.5" name="external" /></a>
              ) : null}
            </div>
          </section>
        ) : null}
      </div>

      <aside>
        <div className="border-t border-[#bdb9af] pt-7">
          <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">Automation path</p>
          <ol className="mt-5">
            {[
              ["01", "Issue intake", "Create a concise title, context, and source request."],
              ["02", "Automated triage", "Apply area, impact, and readiness labels."],
              ["03", "Specification", "Expand scope, states, risks, and acceptance criteria."],
              ["04", "Ready for build", "Mark the issue when implementation can begin."],
            ].map(([number, title, detail]) => (
              <li className="grid grid-cols-[36px_1fr] gap-3 border-b border-[#d0ccc3] py-5" key={number}>
                <span className="font-serif text-sm text-[#777342]">{number}</span><span><span className="block text-[10px] font-semibold uppercase tracking-[0.16em]">{title}</span><span className="mt-2 block text-xs leading-5 text-[#716e67]">{detail}</span></span>
              </li>
            ))}
          </ol>
        </div>

        <div className="mt-11 border-t border-[#bdb9af] pt-7">
          <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">Recent requests</p>
          {recentState === "loading" ? (
            <p className="mt-5 text-xs leading-5 text-[#716e67]">Loading persisted requests...</p>
          ) : recentState === "error" ? (
            <p className="mt-5 border-l-2 border-[#9b6a46] pl-4 text-xs leading-5 text-[#7b4429]">
              Recent requests could not be loaded. Existing records remain in SQLite.
            </p>
          ) : recentRequests.length === 0 ? (
            <p className="mt-5 text-xs leading-5 text-[#716e67]">
              No improvement requests have been submitted yet.
            </p>
          ) : (
            <ul className="mt-4">
              {recentRequests.map((request) => (
              <li className="border-b border-[#d0ccc3] py-5" key={request.issue}>
                <div className="flex items-start justify-between gap-4"><span className="text-[9px] font-semibold tracking-[0.15em] text-[#777342]">{request.issue}</span><StatusPill status={request.status} /></div>
                <p className="mt-3 font-serif text-lg leading-snug">{request.title}</p>
                <p className="mt-2 text-[9px] uppercase tracking-[0.16em] text-[#858178]">{request.date}</p>
              </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
