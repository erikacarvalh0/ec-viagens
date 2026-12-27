import { after } from "next/server";

import { sendEmail } from "@/features/notifications/email";

/** What each alert says, in pt-BR. Nothing personal goes in an alert. */
const ALERTS = {
  payment_reconciliation_failed: {
    subject: "Falha ao processar aviso de pagamento",
    action: "O Asaas vai tentar de novo. Se continuar, confira a fila de webhooks no painel do Asaas e os logs da Vercel.",
  },
  payment_webhook_unreconciled: {
    subject: "Aviso de pagamento sem correspondência",
    action: "O Asaas enviou um evento que não mudou nenhuma cobrança. Confira os webhooks recentes no painel do Asaas (docs/asaas-webhook.md explica cada resultado).",
  },
  reminder_processing_failed: {
    subject: "Falha no envio diário de lembretes",
    action: "Confira a tabela CronRun e os logs da Vercel (docs/payment-reminders.md).",
  },
  reminder_skipped_without_link: {
    subject: "Cobranças sem link ficaram sem lembrete",
    action: "Na página de pagamentos da viagem, gere o link das cobranças marcadas com \"Sem link: não recebe lembretes\".",
  },
  reminder_review_required: {
    subject: "Lembretes aguardando revisão",
    action: "Confira o envio no painel do Resend antes de marcar como revisado na página de lembretes.",
  },
} as const;

type Alert = {
  event: keyof typeof ALERTS;
  /** Non-personal detail, such as a count or a result code. */
  detail?: string;
};

/**
 * Sends the alert. The key and the content are the same for a whole hour, so
 * Resend delivers a burst of identical failures as a single e-mail.
 */
export async function sendOperatorAlert({ event, detail }: Alert, now = new Date()) {
  const to = process.env.OPERATOR_ALERT_EMAIL;
  if (!to) return;

  const hour = now.toISOString().slice(0, 13);
  const { subject, action } = ALERTS[event];
  const lines = [
    `${subject}.`,
    action,
    `Evento: ${event}${detail ? ` (${detail})` : ""}. Hora: ${hour}h UTC. Outros iguais nesta hora não geram novo e-mail.`,
  ];

  try {
    await sendEmail({
      to,
      subject: `[EC Viagens] ${subject}`,
      text: lines.join("\n\n"),
      html: lines.map((line) => `<p>${line}</p>`).join("\n"),
    }, `operator-alert/${event}/${detail ?? "-"}/${hour}`);
  } catch {
    console.warn(JSON.stringify({ event: "operator_alert_not_sent", alert: event }));
  }
}

/** E-mails the operator once the response is sent, so an alert never delays or fails the request. */
export function alertOperator(alert: Alert) {
  after(() => sendOperatorAlert(alert));
}
