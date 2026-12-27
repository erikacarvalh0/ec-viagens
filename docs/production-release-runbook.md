# EC Viagens — production release runbook

## Release gates

- Merge only PRs with passing Application CI, PostgreSQL Integration and Prisma Schema Check.
- Run full end-to-end smoke tests on a production-like environment: signup, login, reset, trip creation, invitation, archiving, historical membership, payment webhook, opt-out and private photo access.
- Confirm that an archived trip remains visible to **all existing participants**. Never delete historical trip memberships on archive.
- Confirm environment variables are configured in the deployment secret manager, not committed to Git. Validate Asaas sandbox versus production credentials, and the Resend API key and verified sender domain, separately.
- Verify HTTPS, secure session cookies, webhook signatures, private storage permissions, rate limits and access-control boundaries.
- Verify the database backup schedule and perform a **restoration drill** on an isolated environment before release.
- Verify health checks, error monitoring, alerts for payment webhook failures, reminder e-mail backlog and storage failures.

## Private beta monitoring gates

### What is automated

- **Uptime:** the workflow **Production uptime** (`.github/workflows/uptime.yml`) probes `/api/health` about every 10 minutes. Three failures in a row, one minute apart, open the issue "Production is not responding", which closes by itself on recovery. GitHub may start scheduled runs late and disables them after 60 days without repository activity, so an external one-minute probe is still recommended.
- **Failure alerts:** with `OPERATOR_ALERT_EMAIL` set (plus `RESEND_API_KEY` and `EMAIL_FROM`), the app e-mails the operator on `payment_reconciliation_failed`, `payment_webhook_unreconciled`, `reminder_processing_failed`, `reminder_skipped_without_link`, and daily while reminders are `REVIEW_REQUIRED`. Identical alerts in the same hour arrive as one e-mail, without personal data (`src/lib/operator-alert.ts`).
- **Not covered:** a cron that Vercel never calls (no `CronRun` row for the day), photo storage failures, and any failure while Resend itself is down.

To test the alerts in staging, set `OPERATOR_ALERT_EMAIL` there and post an invalid event to the webhook with the staging token; an "Aviso de pagamento sem correspondência" e-mail should arrive:

```sh
curl -X POST -H "asaas-access-token: $ASAAS_WEBHOOK_TOKEN" -d '{}' https://<staging-host>/api/webhooks/asaas
```

### Checks

Configure an external HTTPS probe of /api/health (every minute); alert the operator after three consecutive non-200 responses. Confirm a 503 produces a readiness_failed event and the response X-Request-Id matches the log. Do not expose raw logs to beta users.

Configure log alerts for payment_reconciliation_failed and reminder_processing_failed (any event), and review notification REVIEW_REQUIRED backlog every day. A correlation ID is diagnostic only, not an authorization token. Never log provider payloads or credentials. Exercise these alerts in staging before enabling real integrations.

Record alert destination, operator, test date, and evidence in the release record. Until the checks are verified, real payments and automatic e-mail reminders must remain disabled through deployment configuration or an independently verified feature gate.

## Deployment sequence

1. Capture release SHA, migration list, environment and rollback owner.
2. Take a verified database backup and record the restore point.
3. Apply versioned Prisma migrations with `prisma migrate deploy` before enabling new application traffic.
4. Deploy the release artifact and run smoke tests on all critical flows.
5. Check application errors, webhook delivery, notification queues and database health.
6. Record approval, deployment SHA and operational evidence.

## Production migrations (GitHub Actions)

The manual workflow **Production database migrations** (`.github/workflows/production-migrations.yml`) applies Prisma migrations to the production database. It mirrors the staging workflow.

One-time setup, in the repository settings:

- Create the environment `production` and add **required reviewers**, so every run waits for an approval.
- In that environment, add the secret `PRODUCTION_DATABASE_URL` (the Neon connection string; prefer the direct one, without `-pooler` in the host, as Prisma migrations take a lock) and the variable `PRODUCTION_DATABASE_HOST` (its hostname only). The workflow refuses any other host, and anything not on `*.neon.tech`.

Each release:

1. Run it from `main` with `operation: status` and `source: staging` to see which migrations are pending.
2. Record a restore point (Neon: note the time, or create a branch of the production database).
3. Run it again with `operation: apply`, `source: staging`, the phrase `APPLY-PRODUCTION-MIGRATIONS` and `backup_confirmed` ticked.
4. Merge staging into main. Vercel then deploys the code that uses the new schema.

Vercel deploys `main` as soon as it changes, so migrations run **before** the release merge. This is safe only for additive migrations (new tables, nullable columns or columns with defaults), which the old code ignores. A migration that drops, renames or tightens something needs two releases: first the code that no longer depends on the old shape, then the migration. To apply after the merge instead, use `source: main`.

The workflow must exist on `main` to show in the Actions tab: it becomes available after the first release that includes it.

## Incident response and rollback

- Pause new deployments and notify the responsible operator.
- For application regressions, redeploy the previously known-good artifact.
- **Do not blindly roll back applied database migrations.** Assess forward fixes or a tested restoration plan, including potential data loss.
- For failed Asaas webhooks, reconcile event identifiers and payment states before retrying. Never blindly issue a second charge.
- For reminder e-mail failures, preserve idempotency and opt-out records; review unknown send state in the Resend dashboard before requeueing.
- For private photos, validate storage access policy before reopening uploads.
- Record incident timeline, impact, resolution and follow-up actions.

## Privacy and retention

[privacy.md](privacy.md) holds the personal data inventory, the proposed legal bases and retention periods, and the export, deletion and incident procedures. Its pending decisions must be made before version 1.0. Confirm production log redaction for tokens, credentials, e-mail addresses, WhatsApp numbers and payment payloads. Archived trips retain historical member links unless a separately reviewed privacy deletion policy applies.

**Status:** operational checklist only; deployment, backups, restore drills, monitoring and E2E checks must be verified in the real environment before declaring version 1.0 ready.
