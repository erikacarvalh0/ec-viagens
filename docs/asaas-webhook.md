# Asaas payment webhooks

Configure the Asaas dashboard webhook endpoint as:

```text
https://<your-deployed-domain>/api/webhooks/asaas
```

Set the webhook authentication token in the Asaas dashboard and set the same
secret as `ASAAS_WEBHOOK_TOKEN` in your server environment. The endpoint
checks the `asaas-access-token` header with a timing-safe comparison.

Subscribe to payment events, at least `PAYMENT_CREATED`, `PAYMENT_CONFIRMED`,
`PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_DELETED`, `PAYMENT_REFUNDED`
and `PAYMENT_RESTORED`. Views and other events are answered with `ignored`.

Event IDs are stored uniquely in `PaymentEvent` to make retries idempotent.

### Responses

Asaas retries every non-2xx answer and pauses the whole webhook queue after
repeated failures, so a single event that can never succeed must not block the
ones behind it. Only transient failures (for example the database being
unavailable) return **HTTP 500** so Asaas retries them. Everything else returns
**HTTP 200** with a `result`:

| `result` | Meaning | Charge changed? |
| --- | --- | --- |
| `processed` | Applied (or deliberately ignored by the reconciliation policy below) | Maybe |
| `duplicate` | This event ID was already handled | No |
| `ignored` | Event type the app does not handle | No |
| `divergent` | The payments Asaas holds for the charge do not add up to its amount (for example the link was paid twice); recorded as `PAYMENT_AMOUNT_MISMATCH` in `PaymentEvent` | No |
| `unmatched` | No local charge has this `externalReference`, payment link or payment ID | No |
| `mismatched` | The `externalReference` and the payment link point at different charges | No |
| `invalid` | The body is not JSON or not a payment event | No |

`divergent`, `unmatched`, `mismatched` and `invalid` also log a
`payment_webhook_unreconciled` warning with the request ID, the result and the
Asaas event and payment IDs (never the payload, which can hold customer data).
Investigate those in the Asaas dashboard. Missing or wrong
`asaas-access-token` still returns 401, and an unset `ASAAS_WEBHOOK_TOKEN`
returns 503: those are configuration errors to fix, not events to skip.

### Reconciliation

Each charge is an Asaas payment link (`billingType: UNDEFINED`): the payer
chooses Pix, boleto or card and up to the plan's `maxInstallments`. Asaas
creates one payment per installment, all carrying the charge ID as
`externalReference`.

An event only says *which* charge changed. Inside a transaction that locks the
charge row, the app lists that charge's payments from the Asaas API
(`src/features/payments/sync.ts`) and rewrites its `ChargeInstallment` rows and
status from them, so events arriving late, out of order or twice cannot leave a
stale status:

- the charge is `PAID` only when every installment is paid, `OVERDUE` when any
  installment is late, `REFUNDED` when any is refunded, otherwise `PENDING`;
- payments Asaas no longer lists are cancelled; when all are gone the charge is
  cancelled;
- `paymentUrl` moves from the link to the next unpaid installment's invoice,
  which is what the page and WhatsApp reminders open;
- on the first purchase the link is deactivated (Asaas cannot delete a link
  with payments), so it cannot be paid twice. The call runs inside the
  transaction: if it fails, nothing is saved and Asaas retries the event.

The event is stored with its type and identifiers only. Replaying an event ID
returns `duplicate` without changes. A failure to reach the Asaas API is
transient and returns 500 so the event is retried.

**Important:** use Sandbox for initial validation. Monitor failures and
reconcile discrepancies in the Asaas dashboard; admins can also refresh a charge
from Asaas with **Atualizar pelo Asaas** on the payments page.
