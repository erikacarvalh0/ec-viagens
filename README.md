# EC Viagens ♡

> **Stack:** Next.js, React 19, TypeScript, Prisma, PostgreSQL, Auth.js, Asaas, Resend,
> AWS S3, Sass, Vitest, Playwright

## Overview

A private app for planning group trips: members, invitations, rides, payment plans and
shared photos in one place. It runs in production.

## Highlights

- **Payments end to end.** Payment plans and individual charges through Asaas, with
  webhook reconciliation and recovery, member balances, reports and CSV export.
- **Access control that respects history.** Every trip read requires membership,
  admin actions require an admin role, and archived trips keep their members so people
  never lose access to past records.
- **Production discipline.** Staging and production environments, controlled database
  migrations and 8 CI workflows.
- **Tested where it matters:** 236 merged PRs, 139 test files and 17 Playwright
  end-to-end suites.
- **Its own design system**, built from a Figma file, with tokens and usage rules.

Private group-trip planning application built with Next.js 15, React 19,
TypeScript, Prisma 6, PostgreSQL, Auth.js, Sass and Vitest.

## Local development

Requires Node.js 22+, npm and PostgreSQL.

```bash
npm ci
cp .env.example .env
# Configure DATABASE_URL and AUTH_SECRET.
npm run db:generate
npm run db:migrate
npm run dev
```

Generate a local secret with `openssl rand -base64 32`. Never commit secrets.

Dependencies are locked by `package-lock.json`. Use `npm ci` for a clean,
reproducible install; when changing dependencies, run `npm install <pkg>` and
commit the updated lockfile in the same pull request.

## Design system

`src/design-system` holds the tokens and components of the EC Viagens design
system, which follows the Figma file "ec-viagens" (see
`src/design-system/README.md`). App code imports its components from
`@/design-system`; the usage rules, including when a raw `<button>` is fine,
are in that file.

## Available functionality

- Google-only sign-in (accounts are created on the first sign-in), authenticated sessions and profile editing. See `docs/google-sign-in.md`.
- Member-only trips, admin editing, safe empty-trip deletion, archive/restore.
- Active and archived trip history; membership and historical access are retained.
- Trip search and departure-date sorting.
- Invitation links with expiry, revocation, renewal and signup/login return flow.
- Member/admin roles and responsibilities.
- Travel information, ride offers, Uber/van interest and ride coordination.
- Payment plans, individual Asaas charges, webhook reconciliation and recovery.
- Financial reports, member balances and CSV export.
- Opt-in e-mail payment reminders (Resend), monthly and on demand, with send tracking and review.
- Private S3 photo gallery, thumbnails, captions, downloads and filters, or a Google Drive folder shown to trip members only.

## Authorization

All trip-specific reads require membership. Administrative actions require
an ADMIN membership. Archiving a trip does **not** remove memberships:
participants must retain access to previous trips and their records.

## Quality checks

```bash
npm run db:generate
npm test
npm run typecheck
npm run lint
npm run build
```

GitHub Actions runs unit tests, typecheck, lint and build. Unit tests use mocked
database boundaries; PostgreSQL integration and end-to-end tests remain
necessary before production.

## Production readiness backlog

- Database-backed integration tests and browser E2E coverage.
- Security, privacy/LGPD and authorization audit.
- Observability, production deployment and operations documentation.
- Additional photo album and bulk-selection workflows.

See `docs/` for feature-specific details and configuration notes.
