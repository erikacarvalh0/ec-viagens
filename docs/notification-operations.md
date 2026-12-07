# Notification operations

When the scheduled worker runs, notifications stuck in `PROCESSING`
for more than 30 minutes are marked `REVIEW_REQUIRED`. This uses a
`processingStartedAt` timestamp set at the moment the worker claims
a notification. Existing processing records with no timestamp are not
automatically changed and should be reviewed manually.

Trip administrators can close `REVIEW_REQUIRED` notifications from the
delivery dashboard. Closing a review sets status to `REVIEWED` and
**does not send or retry** the e-mail.

Always check the Resend dashboard (Emails) before closing an uncertain
send. A timeout can occur after Resend accepts an e-mail, so automatic
retries could produce duplicate reminders. Each request carries the
idempotency key `payment-reminder/<notification id>`, so Resend ignores a
repeat of the same reminder within 24 hours.

Database schema change: add `Notification.processingStartedAt`.
Apply the Prisma schema change to deployed databases before enabling the worker.
