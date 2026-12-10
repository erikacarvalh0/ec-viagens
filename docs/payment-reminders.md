# Payment reminders

Participants with an open charge (pending or overdue) receive payment
reminders by e-mail, at the address of their Google account. E-mails are
sent through [Resend](https://resend.com) with a plain `fetch` call
(`src/features/notifications/email.ts`); there is no SDK dependency.

Reminders used to go by WhatsApp. That integration is archived; see
`docs/whatsapp-integration.md`.

## Consent

Reminders are opt-in. The participant allows them at `/settings/notifications`;
consent is stored as `User.paymentReminderConsentAt` and defaults to **not
granted**. Withdrawing consent cancels the participant's queued reminders.
Reminders already being sent are not touched, but the dispatcher checks
consent again right before sending.

Admins see whether each participant consents: without consent, "Agendar
lembrete" is disabled with the reason (the server refuses it too). When a
charge's latest reminder was cancelled because the participant withdrew
consent, the charge says so, and the reminders page gives each cancelled
reminder's reason (`cancelledReminderReason`, inferred from the charge as it
is now, since the reason is not stored).

The opt-in covers payment reminders from this application only. Do not reuse
it for promotional messages.

## Monthly reminders

Every open charge gets a reminder once a month, on `Charge.reminderDay`. It
starts as the day the participant was added to the plan (the day the charge
was issued, in Brazil). A day past the end of a shorter month falls on the
month's last day: day 31 reminds on November 30th. No reminder goes out on the
day the charge is issued, since the participant has just received the link.

On their own charge, the participant can change the day or stop the reminders
(`remindersStoppedAt`). Stopping also cancels reminders already queued for that
charge, including ones scheduled by an admin, and admins can no longer schedule
new ones. Reminders stop by themselves once every installment is paid, because
a paid charge is no longer open. They also stop for archived trips and for
participants without consent.

## Reminders scheduled by an admin

On the payments page, in a charge's "Detalhes", an admin can schedule one
extra reminder for an open charge with a payment link ("Agendar lembrete"). It goes out at 15:00 UTC on
the next calendar day (12:00 in São Paulo), the same time as monthly reminders.

The reminders page (`/payments/notifications`, layout 23) lists the latest
100 reminders in a table: participant, charge, schedule, state and the next
step (the reason a reminder was cancelled, when it was sent, or "Marcar como
revisado" for a result that needs review).

## Queue and sending

Reminders are stored in `Notification` with kind `PAYMENT_REMINDER`. The
unique `(kind, referenceId, scheduledFor)` key gives each charge at most one
reminder per day, so running the cron twice is harmless. `recipient` holds the
e-mail the reminder is addressed to; reminders from before e-mail keep the
WhatsApp number they were addressed to.

The daily cron (`GET /api/cron/payment-reminders`, `vercel.json`) first queues
the day's monthly reminders (`scheduleMonthlyReminders`), then sends what is
due (`dispatchDuePaymentReminders`). Before sending, the dispatcher checks
again that the charge is open, has a payment link and has not been stopped,
that the participant still consents, and that their e-mail is still the one
the reminder was addressed to. Otherwise the reminder is cancelled.

A charge without a payment link (Asaas failed while issuing it) gets no
reminder, since the e-mail is the link. Admins see "Sem link: não recebe
lembretes" on its row in the payments list; "Gerar link de pagamento" in its
"Detalhes" fixes it, and reminders resume from the next reminder day.

### Cron runs

Each authorized run of the cron is stored in `CronRun`, because Vercel keeps
runtime logs only briefly on the current plan. A run records whether sending
was off (`disabled`), how many monthly reminders it queued (`scheduled`) and
sent (`sent`), the charges due a reminder that day but left out for lacking a
link (`chargesWithoutLink`), and, on failure, the error's class only (its
message can carry private data). `requestId` matches the `X-Request-Id` of a
failed response and the `reminder_*` log lines. No row for a day means Vercel
did not call the cron, or the call was refused (missing or wrong `CRON_SECRET`).

```sql
SELECT "startedAt", status, disabled, scheduled, sent, "chargesWithoutLink", error
FROM "CronRun" WHERE job = 'payment-reminders' ORDER BY "startedAt" DESC LIMIT 14;
```

A reminder is claimed (`PROCESSING`) before Resend is called and is never
retried automatically: a failure or timeout marks it `REVIEW_REQUIRED` (see
`docs/notification-operations.md`). `SENT` means Resend accepted the e-mail,
not that it reached the inbox. Bounces show up in the Resend dashboard.

The e-mail links to the payment page on Asaas and, when `NEXT_PUBLIC_APP_URL`
is set, to the trip's payments page, where the participant changes the day or
stops the reminders.

## Configuration

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | API key with "Sending access" only. |
| `EMAIL_FROM` | Sender on a domain verified in Resend, e.g. `EC Viagens <lembretes@example.com>`. |
| `EMAIL_REMINDERS_ENABLED` | `true` to queue and send. Anything else turns both off. |
| `CRON_SECRET` | Random secret; Vercel sends it to the cron as a bearer token. |
| `NEXT_PUBLIC_APP_URL` | Base URL used for the link to the payments page. |

Nothing is queued while `EMAIL_REMINDERS_ENABLED` is off, so turning sending on
later does not deliver a backlog of old monthly reminders. Reminders an admin
scheduled meanwhile do stay queued and go out on the next run.

Vercel runs crons on production deployments only. To test in staging, call
the endpoint by hand with the staging `CRON_SECRET`:

```sh
curl -H "Authorization: Bearer $CRON_SECRET" https://<staging-host>/api/cron/payment-reminders
```

### Setting up Resend

1. Create a Resend account and add the sending domain (Domains → Add domain).
   Add the DNS records it shows (SPF and DKIM) at the DNS provider and wait for
   the domain to show as verified. Until then, sends fail with HTTP 403.
2. Create an API key with "Sending access" restricted to that domain, and set
   the variables above in Vercel. Use separate keys for staging and production.
3. In staging, allow reminders at `/settings/notifications`, schedule a
   reminder for your own charge, run the cron by hand the next day after 12:00
   (São Paulo), and check the e-mail and the "Lembretes de pagamento"
   page.

The free plan sends up to 100 e-mails a day and 3,000 a month, including
received e-mails ([Resend: account quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits)).
