# GitHub site-improvement integration

The authenticated admin endpoint accepts a natural-language request, persists it to SQLite, and creates an issue in `daeyeol-oai/atlier-next`. The issue receives `triage:requested`; the issue-triage workflow then uses OpenAI Structured Outputs to replace the managed specification block and apply classification labels.

## Application configuration

Prefer a GitHub App installation with only:

- Metadata: read
- Issues: read and write

Server environment variables:

```text
GITHUB_REPOSITORY=daeyeol-oai/atlier-next
GITHUB_APP_ID=
GITHUB_APP_INSTALLATION_ID=
GITHUB_APP_PRIVATE_KEY=
```

`GITHUB_TOKEN` or `GH_TOKEN` is supported for local development, but a narrowly scoped GitHub App is the production default. Tokens and private keys never enter browser responses. When no credentials are configured, the admin API persists a `DRAFT` request and returns the exact issue preview with `mode: "queued"`.

## Actions configuration

Configure the repository Actions secret `OPENAI_API_KEY`. The optional Actions variable `OPENAI_TRIAGE_MODEL` defaults to `gpt-5.5`.

The label-sync workflow creates and updates the whitelisted labels after changes land on `main`. Manual issue forms use `triage:manual`, which prevents public submissions from consuming model quota. A maintainer can apply `triage:requested` to opt an issue into automated triage.

## API

```text
GET  /api/admin/improvements
POST /api/admin/improvements
GET  /api/admin/improvements/:id
```

`POST` requires an admin session and JSON `{ "prompt": "..." }`. Clients should send an `Idempotency-Key` header with 8-128 safe characters and reuse it after ambiguous failures. The detail endpoint polls GitHub server-side and maps labels to `TRIAGING`, `SPEC_READY`, or `FAILED` while caching the rendered specification in SQLite.

All mutating requests enforce same-origin checks, reject likely secrets, cap input at 4,000 characters, and apply a per-admin intake rate limit.
