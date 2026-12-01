# Payment reminder scheduling

Administrators can schedule a payment reminder for an unpaid trip charge.
The participant must have a valid WhatsApp number and the charge must have
an Asaas payment URL.

Reminders are stored in `Notification` with kind `PAYMENT_REMINDER`.
The unique `(kind, referenceId, scheduledFor)` key prevents duplicate
scheduling for the same charge and calendar day. The initial schedule is
15:00 UTC on the next calendar day (12:00 in São Paulo).

**This phase only queues reminders; it does not send WhatsApp messages.**
No external messaging provider is contacted. Before enabling delivery,
implement explicit messaging consent, approved WhatsApp templates,
a protected scheduled worker, status revalidation immediately before send,
retries, and provider webhook delivery receipts. Do not mark notifications
as sent until the provider accepts them.

## Monthly reminders

Every open charge (pending or overdue) gets a WhatsApp reminder once a month,
on `Charge.reminderDay`. It starts as the day the participant was added to the
plan (the day the charge was issued, in Brazil). A day past the end of a
shorter month falls on the month's last day: day 31 reminds on November 30th.
No reminder goes out on the day the charge is issued, since the participant
has just received the link.

On their own charge, the participant can change the day or stop the reminders
(`remindersStoppedAt`). Stopping also cancels reminders already queued for that
charge, including ones scheduled by an admin, and admins can no longer schedule
new ones. Reminders stop by themselves once every installment is paid, because
a paid charge is no longer open. They also stop for archived trips and for
participants without WhatsApp or consent.

The daily cron (`GET /api/cron/payment-reminders`) first queues the day's
reminders (`scheduleMonthlyReminders`), then sends what is due. Each charge gets
at most one reminder per day, so running the cron twice is harmless. Nothing is
queued while `WHATSAPP_REMINDERS_ENABLED` is off, so turning sending on later
does not deliver a backlog of old reminders.
