# WhatsApp integration (archived)

Payment reminders went by WhatsApp (Meta Cloud API) until December 2026, and
now go by e-mail (`docs/payment-reminders.md`). The WhatsApp code was removed
from the main line and kept in the branch **`archive/whatsapp-reminders`**
(commit `18ed96b`, the last staging commit with it).

## Why it stopped

Right after it was created, Meta restricted the WhatsApp Business Account: the
message templates page showed a restricted-account banner, and templates could
not be created until the business was verified with company documents. The
project has no registered company (CNPJ), so no template could be approved.
Without an approved template the Cloud API cannot start a conversation, and
the free-form text only works within 24 hours of a message from the
participant.

## What the archived code did

| Path in the branch | Role |
| --- | --- |
| `src/features/notifications/whatsapp.ts` | Sent the approved template (`WHATSAPP_PAYMENT_TEMPLATE`, language `WHATSAPP_TEMPLATE_LANGUAGE`, default `pt_BR`) with body parameters `[name, paymentUrl]` to `graph.facebook.com/<version>/<phone number ID>/messages`, with a 10 s timeout. |
| `src/features/notifications/template-config.ts` | Validated the template name and language. |
| `src/app/api/webhooks/whatsapp/route.ts` | Webhook: `GET` answered Meta's verification (`WHATSAPP_VERIFY_TOKEN`); `POST` checked `X-Hub-Signature-256` with `WHATSAPP_APP_SECRET`, capped the body at 1 MB and passed it on. |
| `src/features/notifications/delivery.ts` | Moved reminders through `SENT` → `DELIVERED` → `READ` from Meta's delivery receipts, and `failed` to `REVIEW_REQUIRED`. |
| `docs/whatsapp-*.md`, `docs/reminder-consent-revocation.md` | Notes on consent, delivery receipts, timeouts, template validation and the webhook body limit. |

Scheduling, consent, the monthly reminders, the dispatcher and the review page
were shared with e-mail and live on in the main line. Environment variables of
the archived code: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`,
`WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_GRAPH_VERSION`
(default `v23.0`), `WHATSAPP_PAYMENT_TEMPLATE`, `WHATSAPP_TEMPLATE_LANGUAGE`
and `WHATSAPP_REMINDERS_ENABLED`.

What stayed in the database:

- `User.whatsapp` is still the participant's contact for the trip group.
- `Notification.recipient` was `recipientWhatsapp`; older reminders keep the
  number they were addressed to.
- The `DELIVERED` and `READ` statuses are no longer set (e-mail has no
  delivery receipts here).

## Bringing it back

On Meta's side, in this order (facts checked on 2026-12-01):

1. A business portfolio with **business verification** done (company
   documents). Without it, a new account can be restricted as above, and the
   limit is 250 distinct recipients per rolling 24 hours.
2. A Meta app with the WhatsApp use case, linked to the portfolio, and the
   Cloud API terms accepted.
3. A system user (admin) with full control of the app and the WhatsApp
   account, and a token that never expires with `whatsapp_business_messaging`
   and `whatsapp_business_management`.
4. An approved **Utility** template with two positional variables, for the
   name and the payment link. The body cannot start or end with a variable,
   and promotional wording gets it moved to Marketing.
5. For production: a dedicated number that is not on the WhatsApp app, a
   payment method on the WhatsApp account, the app published (Live mode needs
   a privacy policy URL), and the webhook pointed at
   `/api/webhooks/whatsapp` with the `messages` field.

Meta charges per delivered template message; a Utility template sent to
Brazil cost about US$0.0068 on the rate card in force from October 2026.

In the code:

1. Restore the files above with
   `git checkout archive/whatsapp-reminders -- <paths>`.
2. Decide how a participant picks the channel. The dispatcher now sends one
   e-mail per reminder; WhatsApp would need its own recipient (the number) and
   its own consent, since `paymentReminderConsentAt` now covers e-mail.
3. Normalize numbers to `55` + area code + number: the profile accepts 10–15
   digits, so a number saved without `55` would be read as a foreign number.
