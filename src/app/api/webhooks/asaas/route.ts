import { randomUUID, timingSafeEqual } from "node:crypto";

import { UNRECONCILED_RESULTS, reconcileAsaasEvent } from "@/features/payments/webhook";
import { alertOperator } from "@/lib/operator-alert";

export const runtime = "nodejs";
const MAX_WEBHOOK_BYTES = 1024 * 1024;

/** Asaas identifiers only; the payload may hold customer data and is never logged. */
function eventIds(payload: unknown) {
  const event = payload as { id?: unknown; payment?: { id?: unknown } } | null;
  return {
    eventId: typeof event?.id === "string" ? event.id : null,
    paymentId: typeof event?.payment?.id === "string" ? event.payment.id : null,
  };
}

function validToken(actual: string | null, expected: string) {
  if (!actual) {
    return false;
  }

  const actualBuffer = Buffer.from(actual);
  const expectedBuffer = Buffer.from(expected);

  return actualBuffer.length === expectedBuffer.length &&
    timingSafeEqual(actualBuffer, expectedBuffer);
}

export async function POST(request: Request) {
  const requestId = randomUUID();
  const startedAt = Date.now();
  const expectedToken = process.env.ASAAS_WEBHOOK_TOKEN;

  if (!expectedToken) {
    return Response.json({ error: "Webhook is not configured." }, { status: 503 });
  }

  if (!validToken(request.headers.get("asaas-access-token"), expectedToken)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 });
  }

  const advertisedSize = Number(request.headers.get("content-length"));
  if (Number.isFinite(advertisedSize) && advertisedSize > MAX_WEBHOOK_BYTES) {
    return Response.json({ error: "Payload too large." }, { status: 413 });
  }

  let payload: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing body.");
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let bytes = 0;
    let body = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_WEBHOOK_BYTES) {
        await reader.cancel();
        return Response.json({ error: "Payload too large." }, { status: 413 });
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    payload = JSON.parse(body);
  } catch {
    payload = null;
  }

  // Asaas retries every non-2xx answer and pauses the whole queue after repeated
  // failures, so events that can never succeed get 200 plus a log for follow-up.
  try {
    const result = payload === null ? "invalid" : await reconcileAsaasEvent(payload);
    if ((UNRECONCILED_RESULTS as readonly string[]).includes(result)) {
      console.warn(JSON.stringify({ event: "payment_webhook_unreconciled", requestId, result, ...eventIds(payload) }));
      alertOperator({ event: "payment_webhook_unreconciled", detail: result });
    }
    return Response.json({ result });
  } catch {
    console.warn(JSON.stringify({ event: "payment_reconciliation_failed", requestId, status: 500, durationMs: Date.now() - startedAt }));
    alertOperator({ event: "payment_reconciliation_failed" });
    return Response.json({ error: "Reconciliation failed." }, { status: 500, headers: { "X-Request-Id": requestId } });
  }
}
