type ReminderEmailInput = {
  to: string;
  name: string;
  tripName: string;
  planName: string;
  paymentUrl: string;
  /** Where the participant changes the day of the reminder or stops it. */
  manageUrl?: string;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

/** Subject and bodies (plain text and HTML) of a payment reminder, in pt-BR. */
export function paymentReminderEmail(input: Omit<ReminderEmailInput, "to">) {
  const subject = `Lembrete de pagamento: ${input.tripName}`;
  const intro = `Este é um lembrete do pagamento de ${input.planName}, da viagem ${input.tripName}.`;
  const paid = "Se você já pagou, pode ignorar este e-mail.";
  const manage = "Para mudar o dia do lembrete ou parar os lembretes, acesse";

  const text = [
    `Olá, ${input.name}!`,
    intro,
    `Pague pelo link: ${input.paymentUrl}`,
    paid,
    ...(input.manageUrl ? [`${manage}: ${input.manageUrl}`] : []),
  ].join("\n\n");

  const link = (href: string, label: string) => `<a href="${escapeHtml(href)}">${escapeHtml(label)}</a>`;
  const html = [
    `<p>Olá, ${escapeHtml(input.name)}!</p>`,
    `<p>${escapeHtml(intro)}</p>`,
    `<p>${link(input.paymentUrl, "Abrir o link de pagamento")}</p>`,
    `<p>${escapeHtml(paid)}</p>`,
    ...(input.manageUrl ? [`<p><small>${escapeHtml(manage)} ${link(input.manageUrl, "a página de pagamentos")}.</small></p>`] : []),
  ].join("\n");

  return { subject, text, html };
}

/** Resend's API, or the end-to-end tests' mock outside production. */
function emailEndpoint() {
  return process.env.NODE_ENV !== "production" && process.env.EMAIL_E2E_MOCK === "true"
    ? "http://127.0.0.1:3101/emails"
    : "https://api.resend.com/emails";
}

/** Whether e-mails can be sent (an API key and a sender are set). */
export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

type EmailMessage = { to: string; subject: string; text: string; html: string };

/**
 * Sends an e-mail through Resend and returns its message ID. The idempotency
 * key makes Resend send it once even if the request is repeated within 24
 * hours.
 */
export async function sendEmail(message: EmailMessage, idempotencyKey: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    throw new Error("E-mail sending is not configured.");
  }

  let response: Response;
  try {
    response = await fetch(emailEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    // Transport errors can include network details; keep the message generic.
    throw new Error("E-mail API request failed.");
  }

  if (!response.ok) {
    throw new Error(`E-mail API request failed (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as { id?: string };
  if (!payload.id) {
    throw new Error("E-mail API did not return a message ID.");
  }

  return payload.id;
}

/** Sends a payment reminder and returns its message ID (see sendEmail). */
export async function sendPaymentReminderEmail(input: ReminderEmailInput, idempotencyKey: string) {
  return sendEmail({ to: input.to, ...paymentReminderEmail(input) }, idempotencyKey);
}
