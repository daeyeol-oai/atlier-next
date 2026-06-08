type Readiness = {
  openai: boolean;
  github: boolean;
  mockPayment: boolean;
};

const capabilities = [
  {
    label: "Realtime concierge",
    description:
      "Secure text and voice sessions use gpt-realtime-2 when the OpenAI credential is available.",
    readiness: "openai" as const,
  },
  {
    label: "GPT-5.5 delegation",
    description:
      "Complex planning, durable-memory work, invoices, and comparison reports use the server-side Agents SDK.",
    readiness: "openai" as const,
  },
  {
    label: "AI Product Studio",
    description:
      "Multilingual drafts and product photography remain review-only until an administrator approves and publishes them.",
    readiness: "openai" as const,
  },
  {
    label: "GitHub specification triage",
    description:
      "Natural-language improvement requests create labeled issues for the repository Action to expand into specifications.",
    readiness: "github" as const,
  },
];

export function AdminSettings({ readiness }: { readiness: Readiness }) {
  return (
    <div className="mt-9 grid gap-12 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,.65fr)]">
      <div>
        <section className="border-t border-[#bdb9af] pt-7">
          <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">
            Runtime capabilities
          </p>
          <div className="mt-4">
            {capabilities.map((capability) => {
              const ready = readiness[capability.readiness];
              return (
                <article
                  className="flex items-start justify-between gap-5 border-b border-[#cbc7be] py-5"
                  key={capability.label}
                >
                  <span>
                    <span className="block text-[10px] font-semibold uppercase tracking-[0.15em]">
                      {capability.label}
                    </span>
                    <span className="mt-2 block max-w-xl text-xs leading-5 text-[#706d66]">
                      {capability.description}
                    </span>
                  </span>
                  <span
                    className={`shrink-0 border px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.14em] ${
                      ready
                        ? "border-[#777342]/40 bg-[#dddec9] text-[#626331]"
                        : "border-[#9b6a46]/35 bg-[#ead9c9] text-[#854b2d]"
                    }`}
                  >
                    {ready ? "Ready" : "Needs configuration"}
                  </span>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mt-12 border-t border-[#bdb9af] pt-7">
          <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">
            Language and governance
          </p>
          <dl className="mt-6 grid gap-0 md:grid-cols-2">
            {[
              ["Default storefront language", "English"],
              ["Supported locales", "English · 한국어 · 简体中文"],
              ["Publishing rule", "All three translations required"],
              ["AI review rule", "Manual approval required"],
            ].map(([term, value]) => (
              <div className="border-b border-[#cbc7be] py-5 md:pr-8" key={term}>
                <dt className="text-[9px] font-semibold uppercase tracking-[0.17em] text-[#6f6c64]">
                  {term}
                </dt>
                <dd className="mt-2 text-sm text-[#2f2e2a]">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 max-w-2xl text-xs leading-5 text-[#706d66]">
            These values are derived from server configuration and editorial policy. Change
            credentials or feature flags in the deployment environment, then redeploy; secrets are
            never sent to this page.
          </p>
        </section>
      </div>

      <aside>
        <div className="sticky top-7 border border-[#bdb9af] bg-[#e8e5dd] p-7">
          <p className="text-[9px] uppercase tracking-[0.24em] text-[#777342]">
            Environment readiness
          </p>
          <dl className="mt-6 space-y-0">
            {[
              ["OpenAI API", readiness.openai ? "Connected" : "Not configured"],
              ["SQLite", "Ready"],
              ["GitHub", readiness.github ? "Connected" : "Not configured"],
              ["Payment", readiness.mockPayment ? "Mock mode enabled" : "Disabled"],
            ].map(([term, value]) => (
              <div
                className="flex items-center justify-between gap-5 border-b border-[#c9c5bb] py-4"
                key={term}
              >
                <dt className="text-[10px] font-semibold uppercase tracking-[0.14em]">{term}</dt>
                <dd className="text-right text-[10px] text-[#626331]">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-7 border-t border-[#c9c5bb] pt-5 text-[10px] leading-5 text-[#706d66]">
            Status is read-only and reflects this server process. It does not reveal credential
            values.
          </p>
        </div>
      </aside>
    </div>
  );
}
