# ATLIER triage context

ATLIER is a premium furniture commerce application built with Next.js App Router, React, Tailwind CSS, and SQLite. English is the default locale, with complete Korean and Simplified Chinese support. The visual direction is a restrained, editorial “Quiet Monograph” system with responsive typography and image-led layouts.

Core customer surfaces include catalog search and filtering, product detail, wishlist, cart, account, mock checkout, orders, invoice downloads, and a Realtime shopping assistant. Core administrator surfaces include product lifecycle review and publishing, AI-assisted product generation, orders, users, audit history, and site-improvement intake.

Engineering invariants:

- Preserve EN/KO/ZH parity and English fallback behavior.
- Do not force editorial headline line breaks; use responsive sizing and balanced wrapping.
- Enforce authentication, role authorization, ownership, server-side price checks, and idempotency at domain boundaries.
- Payment is explicitly a demo flow; never collect or persist real card details.
- AI-created products require human review before publishing.
- Realtime and GPT-5.5 activity is recorded in a normalized SQLite event ledger with sensitive data redacted.
- Meaningful customer and admin actions should remain accessible through the shared semantic tool registry.
- Changes must include appropriate unit, integration, and end-to-end verification, plus responsive and accessibility coverage.
