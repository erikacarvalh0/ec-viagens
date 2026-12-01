import { ExternalServiceError } from "@/lib/errors";

import { planInstallments } from "./schema";

/** Fields of an Asaas payment that the app reads; see the Asaas `/v3/payments` docs. */
export type AsaasPayment = {
  id: string;
  status: string;
  value: number;
  dueDate: string;
  invoiceUrl?: string | null;
  externalReference?: string | null;
  paymentLink?: string | null;
  installmentNumber?: number | null;
  /** How it was paid or is to be paid: CREDIT_CARD, BOLETO, PIX... */
  billingType?: string | null;
  paymentDate?: string | null;
  clientPaymentDate?: string | null;
  confirmedDate?: string | null;
};

type ChargeLinkInput = {
  chargeId: string;
  amountCents: number;
  maxInstallments: number;
  tripName: string;
  planName: string;
  memberName: string;
};

/** Business days a boleto generated from the link stays payable. */
const BOLETO_DAYS_TO_PAY = 5;

/**
 * Asaas error bodies look like `{ errors: [{ code, description }] }`. Only the
 * codes are kept: descriptions can echo submitted personal data.
 */
async function asaasErrorCodes(response: Response): Promise<string[]> {
  try {
    const body = (await response.json()) as { errors?: Array<{ code?: unknown }> };
    return (body.errors ?? [])
      .map((error) => error.code)
      .filter((code): code is string => typeof code === "string")
      .slice(0, 5);
  } catch {
    return [];
  }
}

async function asaasRequest<T>(method: "GET" | "POST" | "PUT", path: string, body?: object): Promise<T> {
  const apiKey = process.env.ASAAS_API_KEY;

  if (!apiKey) {
    throw new Error("ASAAS_API_KEY is not configured.");
  }

  const testHost = process.env.NODE_ENV !== "production" && process.env.ASAAS_ENVIRONMENT !== "production" && process.env.ASAAS_E2E_MOCK === "true"
    ? "http://127.0.0.1:3101"
    : undefined;
  const host = testHost ?? (process.env.ASAAS_ENVIRONMENT === "production"
    ? "https://api.asaas.com"
    : "https://api-sandbox.asaas.com");

  let response: Response;
  try {
    response = await fetch(`${host}/v3/${path}`, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        access_token: apiKey,
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    // Transport errors can include network details; keep the message generic.
    throw new Error("Asaas API request failed.");
  }

  if (!response.ok) {
    throw new ExternalServiceError(`Asaas API request failed (HTTP ${response.status}).`, {
      status: response.status,
      codes: await asaasErrorCodes(response),
    });
  }

  return (await response.json()) as T;
}

/**
 * Creates the Asaas payment link for one charge. The payer chooses Pix, boleto
 * or card and up to `maxInstallments` installments; Asaas copies the charge ID
 * (externalReference) to every payment it creates from the link.
 */
export async function createChargePaymentLink(input: ChargeLinkInput) {
  // Asaas refuses the whole link if an installment would be under its minimum.
  const installments = planInstallments(input);
  const result = await asaasRequest<{ id?: string; url?: string }>("POST", "paymentLinks", {
    name: `${input.tripName} · ${input.planName}`,
    description: `Participante: ${input.memberName}`,
    value: input.amountCents / 100,
    billingType: "UNDEFINED",
    chargeType: installments > 1 ? "INSTALLMENT" : "DETACHED",
    ...(installments > 1 ? { maxInstallmentCount: installments } : {}),
    dueDateLimitDays: BOLETO_DAYS_TO_PAY,
    externalReference: input.chargeId,
  });

  if (!result.id || !result.url) {
    throw new Error("Asaas did not return a valid payment link.");
  }

  return { id: result.id, url: result.url };
}

/**
 * Stops new purchases through a link (Asaas refuses to delete links that
 * already have payments). A link removed in the Asaas panel is already closed.
 */
export async function deactivateAsaasPaymentLink(linkId: string) {
  try {
    await asaasRequest("PUT", `paymentLinks/${encodeURIComponent(linkId)}`, { active: false });
  } catch (error) {
    if (!(error instanceof ExternalServiceError && error.details.status === 404)) throw error;
  }
}

/** All payments (installments included) created for a charge, matched by its externalReference. */
export async function listAsaasPaymentsForCharge(chargeId: string): Promise<AsaasPayment[]> {
  // 100 is the Asaas page maximum, well above the 12-installment limit.
  const query = new URLSearchParams({ externalReference: chargeId, limit: "100" });
  const result = await asaasRequest<{ data?: AsaasPayment[] }>("GET", `payments?${query}`);
  return (result.data ?? []).filter((payment) => payment.externalReference === chargeId);
}
