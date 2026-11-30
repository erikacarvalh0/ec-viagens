import { ExternalServiceError } from "@/lib/errors";

type CustomerInput = {
  name: string;
  email: string;
  /** 11 digits; required by Asaas. */
  cpfCnpj: string;
};

type PaymentInput = {
  customer: string;
  value: number;
  dueDate: string;
  externalReference: string;
};

type PaymentResponse = { id: string; invoiceUrl: string };

/**
 * Asaas error bodies look like `{ errors: [{ code, description }] }`. Only the
 * codes are kept: descriptions can echo submitted data such as a CPF.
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

async function asaasPost<T>(path: string, body: object): Promise<T> {
  const apiKey = process.env.ASAAS_API_KEY;

  if (!apiKey) {
    throw new Error("ASAAS_API_KEY is not configured.");
  }

  const host = process.env.ASAAS_ENVIRONMENT === "production"
    ? "https://api.asaas.com"
    : "https://api-sandbox.asaas.com";

  let response: Response;
  try {
    response = await fetch(`${host}/v3/${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      access_token: apiKey,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    });
  } catch {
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

export async function createAsaasCustomer(customer: CustomerInput) {
  const result = await asaasPost<{ id: string }>("customers", customer);

  if (!result.id) {
    throw new Error("Asaas did not return a customer ID.");
  }

  return result.id;
}

export async function createAsaasPayment(input: PaymentInput) {
  const result = await asaasPost<PaymentResponse>("payments", {
    ...input,
    billingType: "UNDEFINED",
  });

  if (!result.id || !result.invoiceUrl) {
    throw new Error("Asaas did not return a valid payment link.");
  }

  return result;
}

type AsaasPaymentLookup = {
  id: string;
  invoiceUrl?: string;
  status: string;
  externalReference?: string;
};

export async function findAsaasPaymentByReference(reference: string) {
  const apiKey = process.env.ASAAS_API_KEY;

  if (!apiKey) {
    throw new Error("ASAAS_API_KEY is not configured.");
  }

  const host = process.env.ASAAS_ENVIRONMENT === "production"
    ? "https://api.asaas.com"
    : "https://api-sandbox.asaas.com";

  const query = new URLSearchParams({ externalReference: reference });
  let response: Response;
  try {
    response = await fetch(`${host}/v3/payments?${query}`, {
    headers: { access_token: apiKey },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Asaas payment lookup failed.");
  }

  if (!response.ok) {
    throw new ExternalServiceError(`Asaas payment lookup failed (HTTP ${response.status}).`, {
      status: response.status,
      codes: await asaasErrorCodes(response),
    });
  }

  const result = (await response.json()) as { data?: AsaasPaymentLookup[] };
  const matches = (result.data ?? []).filter(
    (payment) => payment.externalReference === reference,
  );

  if (matches.length > 1) {
    throw new Error("Multiple Asaas payments found for the same reference.");
  }

  return matches[0] ?? null;
}
