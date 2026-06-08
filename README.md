# ATLIER

ATLIER is a multilingual premium furniture storefront and studio built with Next.js, React, Tailwind CSS, and SQLite. It includes customer accounts, persisted carts and wishlists, mock checkout, AI-assisted product review, GitHub-backed improvement requests, and a Realtime shopping assistant with durable tool history and generated PDF artifacts.

## Local Development

Requirements: Node.js 22.13 or newer and pnpm.

```bash
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://127.0.0.1:3000/en](http://127.0.0.1:3000/en). English is the default locale; Korean and Simplified Chinese are available under `/ko` and `/zh`.

Set `OPENAI_API_KEY` in `.env.local` to enable live AI product development, Realtime assistance, image generation, and GPT-5.5 delegation. Without it, explicitly enabled demo paths remain available where indicated in the UI.

SQLite is initialized on first server access at `DATABASE_PATH` and idempotently seeded with the localized catalog. The schema uses migrations for users, sessions, products, carts, orders, agent history, memories, artifacts, and improvement requests.

## Development Admin

When no seed-admin variables are configured and `NODE_ENV` is not `production`, the database creates this development-only account:

```text
Email: admin@atlier.local
Password: AtlierDemo!2026
```

Override it in `.env.local` with:

```bash
SEED_ADMIN_EMAIL=your-admin@example.com
SEED_ADMIN_PASSWORD=use-a-strong-unique-password
SEED_ADMIN_NAME="Studio Admin"
```

Never use the fallback credentials outside local development. Production requires an `AUTH_SECRET` of at least 32 characters. The application does not create a fallback production admin and rejects the placeholder `change-me-before-production` seed password.

## Verification

```bash
pnpm verify
```

Individual checks are available as `pnpm lint`, `pnpm typecheck`, `pnpm test`, and `pnpm build`.

## Key Environment Variables

- `DATABASE_PATH`: SQLite database file, default `./data/atlier.db`
- `AUTH_SECRET`: HMAC secret for opaque session-token hashes; required in production
- `ASSISTANT_SECRET`: optional separate HMAC secret for assistant conversation cookies; falls back to `AUTH_SECRET`
- `ATLIER_TRUST_PROXY`: trust forwarded host/protocol/IP headers only when a controlled reverse proxy overwrites them
- `OPENAI_API_KEY`: server-only OpenAI credential
- `OPENAI_DEMO_MODE`: explicit `1` opt-in for deterministic demo AI responses; production never falls back to demo mode just because the API key is missing
- `OPENAI_REALTIME_MODEL`: Realtime shopping assistant model
- `OPENAI_AGENT_MODEL`: delegated long-running agent model
- `GITHUB_REPOSITORY`: target repository for improvement issues
- `GITHUB_TOKEN` or `GH_TOKEN`: direct token for local GitHub issue delivery; use a fine-grained token limited to the target repository
- `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY`: preferred GitHub App credentials for deployed environments
- `ARTIFACT_STORAGE_DIR`, `MEDIA_STORAGE_DIR`: generated artifact and media locations
- `ENABLE_MOCK_PAYMENT`: enables the clearly labeled mock checkout flow
