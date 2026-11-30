# Asaas payment webhooks

Configure the Asaas dashboard webhook endpoint as:

```text
https://<your-deployed-domain>/api/webhooks/asaas
```

Set the webhook authentication token in the Asaas dashboard and set the same
secret as `ASAAS_WEBHOOK_TOKEN` in your server environment. The endpoint
checks the `asaas-access-token` header with a timing-safe comparison.

Subscribe to payment events, including `PAYMENT_CONFIRMED`,
`PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_DELETED`,
`PAYMENT_REFUNDED`, and `PAYMENT_RESTORED`.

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
| `divergent` | `payment.value` is missing or differs from the local amount; recorded as `PAYMENT_AMOUNT_MISMATCH` in `PaymentEvent` | No |
| `unmatched` | No local charge has this payment ID or `externalReference` | No |
| `mismatched` | The payment ID and `externalReference` point at different charges | No |
| `invalid` | The body is not JSON or not a payment event | No |

`divergent`, `unmatched`, `mismatched` and `invalid` also log a
`payment_webhook_unreconciled` warning with the request ID, the result and the
Asaas event and payment IDs (never the payload, which can hold customer data).
Investigate those in the Asaas dashboard. Missing or wrong
`asaas-access-token` still returns 401, and an unset `ASAAS_WEBHOOK_TOKEN`
returns 503: those are configuration errors to fix, not events to skip.

### Reconciliation policy (finance--task-12)

Paid charges ignore late overdue and restored events. Cancelled charges ignore
all transitions except refunds; refunded charges remain refunded. These rules
also prevent a late payment confirmation from reopening a terminal charge.
Cancellation and refund clear `paidAt`. Distinct confirmation/receipt events
preserve an existing payment date, filling it only when absent.

Every supported event for a matching charge is recorded with its external ID,
type and payload, even when the transition is ignored. Replaying the same event
ID does not update the charge. The state/event matrix and repeated payment
notifications are covered in `src/features/payments/webhook.test.ts`.

**Important:** use Sandbox for initial validation. Payment links are issued in
the previous phase; this endpoint only reconciles existing local charges.
Monitor failures and reconcile discrepancies in the Asaas dashboard before
attempting to reissue a charge.
