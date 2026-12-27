# EC Viagens ♡

A private web app for planning group trips: who is going, how everyone gets
there, who has paid and the trip's photos, in one place that only the trip's
members can see.

Live at [viagens.erikacarvalho.dev](https://viagens.erikacarvalho.dev). The
interface is in Brazilian Portuguese.

It is also where I study AI-assisted development: how to plan work for coding
agents and keep what they deliver reliable.

## How it was built

I defined the requirements, scope and priorities, and directed AI coding agents
that implemented them. The process is what keeps the result reliable:

- **Clear scope per task.** Work is split into small pull requests, and the
  business rules and the reasons behind them are written down in `docs/`.
- **Human review.** I review and merge every pull request and decide when to
  release.
- **Automated checks.** CI runs types, lint, unit tests, PostgreSQL integration
  tests and Playwright browser tests.
- **Separate environments.** Changes go to staging first, then to production,
  and database migrations run through their own manual workflows.

## Features

### Accounts and profile

- Sign-in with Google only. An account is created on the first sign-in
  ([docs/google-sign-in.md](docs/google-sign-in.md)).
- Profile with name, state, city (searchable list of Brazilian
  municipalities) and WhatsApp number
  ([docs/member-profile.md](docs/member-profile.md)).
- Communication preferences: opt-in to payment reminders by e-mail.

### Trips

- Create, edit, archive, restore and delete trips (only empty trips can be
  deleted). A trip has dates, destination (city/state), a map link, a theme
  and an optional WhatsApp group link.
- Trip list with search and sorting by departure date, plus a history of
  archived trips. Archiving keeps every membership, so past participants keep
  access to old trips and their records.
- Overview page (`/dashboard`) that adapts to the user's role in the next
  trip: admin, member with a function, or participant
  ([docs/overview.md](docs/overview.md)).

### Members and invitations

- Two roles per trip: **admin** and **participant**. Members can also hold a
  function (for example, van coordination).
- Invitation links with expiry, revocation and renewal. They lead through
  sign-in back to the trip and list who joined through each link
  ([docs/invitation-management.md](docs/invitation-management.md)).
- Participants page with each member's role and function; admins manage
  access from there ([docs/participants-page.md](docs/participants-page.md)).

### Transport

- Each member records their outbound and return dates, time of day and
  origin, their transport mode, and whether they offer a ride, need one,
  want to share an Uber or are interested in a van.
- Group transport page with ride lists. Each list is shown only to the people
  it concerns, with WhatsApp links to the others
  ([docs/ride-lists.md](docs/ride-lists.md)).
- Reminders for members who haven't said how they are travelling.

### Payments

- Payment plans with an amount per participant and optional installments.
  Issuing a plan creates one [Asaas](https://www.asaas.com) charge with its
  own payment link for each participant selected
  ([docs/payment-plans.md](docs/payment-plans.md)).
- Asaas webhook that updates charges, with idempotent events and recovery
  for failed or missing links ([docs/asaas-webhook.md](docs/asaas-webhook.md)).
- Financial report with received and outstanding amounts and member balances,
  and a CSV export ([docs/financial-csv-export.md](docs/financial-csv-export.md)).
- Participants see only their own charges.

### Payment reminders

- Opt-in e-mail reminders sent through [Resend](https://resend.com): a monthly
  reminder for each open charge, plus reminders that admins schedule.
- A daily Vercel cron sends them. Admins can see what was sent and review
  failures ([docs/payment-reminders.md](docs/payment-reminders.md)).

### Photos

- The gallery can use either of two sources. Both are visible only to trip
  members:
  - a **Google Drive folder** that the group already uses, read through a
    service account ([docs/drive-photo-gallery.md](docs/drive-photo-gallery.md));
  - a **private S3 bucket**, with uploads, generated thumbnails, captions,
    filters, pagination and downloads ([docs/trip-photos.md](docs/trip-photos.md)).

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | [Next.js 15](https://nextjs.org) (App Router, Server Components, Server Actions), React 19, TypeScript |
| Database | PostgreSQL with [Prisma 6](https://www.prisma.io) (versioned migrations in `prisma/migrations`) |
| Authentication | [Auth.js](https://authjs.dev) (`next-auth` v5) with the Google provider |
| Validation | [Zod](https://zod.dev) |
| Styling | Sass modules and a local design system (`src/design-system`) |
| Payments | Asaas API (payment links and webhooks) |
| E-mail | Resend HTTP API |
| Photos | AWS S3 (private bucket), `sharp` for thumbnails, Google Drive API |
| Tests | [Vitest](https://vitest.dev) (unit and PostgreSQL integration), [Playwright](https://playwright.dev) (browser E2E) |
| Hosting | Vercel (app and cron), Neon (PostgreSQL) |

No SDK is used for Asaas, Resend, Google Drive or S3. Each integration
calls its HTTP API directly with `fetch`.

## Project structure

```text
src/
  app/              Routes (App Router): pages, API routes, layouts
    (app)/          Authenticated area: dashboard, trips, settings…
    api/            Auth, Asaas webhook, cron, photos, health check
  features/         Domain logic and UI per feature
                    (auth, trips, members, travel, payments,
                     notifications, photos, profile, dashboard…)
  design-system/    Tokens and shared components (see its README)
  lib/              Auth, Prisma client, session and shared helpers
  integration/      PostgreSQL integration tests and migration checks
prisma/             Schema and migrations
e2e/                Playwright tests and a mock Asaas server
docs/               Notes on each feature, configuration and operations
```

App code imports UI components from `@/design-system`. The design system
follows the Figma file "ec-viagens", and its usage rules are in
[src/design-system/README.md](src/design-system/README.md).

## Getting started

### Requirements

- Node.js 22+ and npm
- PostgreSQL
- A Google OAuth client (required, because sign-in is Google-only)

### Setup

```bash
npm ci
cp .env.example .env      # then fill in the values below
npm run db:generate       # generate the Prisma client
npm run db:migrate        # apply migrations to your local database
npm run dev               # http://localhost:3000
```

Use `npm ci` for a reproducible install from `package-lock.json`. When you
change a dependency, commit the updated lockfile with it.

### Environment variables

All variables are listed in [.env.example](.env.example). Never commit real
values.

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `AUTH_SECRET` | yes | Session secret (`openssl rand -base64 32`) |
| `AUTH_URL`, `NEXT_PUBLIC_APP_URL` | yes | Public URL of the app (invitation links are built from it) |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | yes | Google OAuth client. Nobody can sign in without them |
| `ASAAS_API_KEY`, `ASAAS_ENVIRONMENT`, `ASAAS_WEBHOOK_TOKEN` | for payments | Asaas credentials (`sandbox` or `production`) and the webhook token |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REMINDERS_ENABLED` | for reminders | E-mail sending. Nothing is sent until `EMAIL_REMINDERS_ENABLED="true"` |
| `CRON_SECRET` | for reminders | Bearer token that Vercel sends to the reminder cron |
| `OPERATOR_ALERT_EMAIL` | for alerts | Address that receives payment and reminder failure alerts (sent through Resend) |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | for Drive gallery | Service account that reads the trips' Drive folders |
| `PHOTOS_ENABLED`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | for S3 gallery | Private photo storage. Off by default |

Each optional integration stays off until it is configured, so a local setup
only needs the database, the auth secret and the Google client.

## How to use

1. **Sign in** with Google and complete your profile (city and WhatsApp
   number are used for transport coordination).
2. **Create a trip** from the trip list. You become its admin.
3. **Invite people** from the trip's participants page ("Convidar pessoa").
   Share the link: whoever opens it signs in and joins the trip.
4. **Assign roles and functions** with "Gerenciar acesso" (for example, a
   second admin or a van coordinator).
5. **Coordinate transport**: each member fills in "Meu transporte", and the
   group page shows who offers or needs a ride, Uber sharing and van
   interest.
6. **Collect payments**: on the payments page, create a plan ("Novo plano")
   and issue charges ("Emitir cobranças"). Each participant gets an Asaas
   payment link, and the status updates when Asaas notifies the app.
7. **Follow the money** in the financial report, or export it as CSV.
8. **Share photos**: link the group's Google Drive folder, or upload to the
   S3 gallery when it is enabled.
9. **Archive the trip** when it is over. It moves to the history, and
   everyone keeps access to it.

## Authorization

Every trip-specific read requires membership in that trip, and every
administrative action requires an admin membership. Server actions take the
user from the authenticated session, never from client input. Archiving a
trip doesn't remove memberships.

## Privacy

[docs/privacy.md](docs/privacy.md) lists the personal data the app holds, who
sees and receives it, and how to answer export and deletion requests under the
LGPD (draft, with decisions pending). The public page is `/privacidade`.

## Quality checks

```bash
npm test             # unit tests (Vitest, database mocked)
npm run typecheck
npm run lint
npm run build
```

- **PostgreSQL integration tests** run against a real database. Locally they
  are opt-in with `RUN_POSTGRES_INTEGRATION=1`
  ([docs/postgres-integration.md](docs/postgres-integration.md)).
- **Browser E2E tests** (`npm run test:e2e`) need an isolated local database
  named `ec_viagens_e2e`. Playwright starts the app and a mock Asaas server
  itself.

GitHub Actions runs the application CI (tests, typecheck, lint, build),
the Prisma schema check, PostgreSQL integration and browser E2E on every
push and pull request.

## Deployment

- Work goes to `staging` through pull requests. A release is a pull request
  from `staging` to `main`, which Vercel deploys to production.
- Database migrations are not applied by the deploy. The manual workflows
  **Staging database migrations** and **Production database migrations**
  (GitHub Actions) apply them.
- The checklist, monitoring gates and rollback steps are in
  [docs/production-release-runbook.md](docs/production-release-runbook.md).

## Documentation

`docs/` has one note for each feature and operational topic: configuration,
business rules, edge cases and the reasons behind them. Start with the notes
linked above.
